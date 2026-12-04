// Used by goatKidding.html (list) and addKidding.html (form).
// Uses its own variable names so it can't clash with animals.js.
let kiddingAdmin = false;

function formatDate(str) {
    // "2026-04-10" -> "April 10, 2026" (avoids the timezone shift of new Date("2026-04-10"))
    const [year, month, day] = str.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric"
    });
}

function makeLine(className, text) {
    const p = document.createElement("p");
    p.className = className;
    p.textContent = text;
    return p;
}

/* ---------- list page ---------- */

function renderKidding() {
    Promise.all([
        fetch("/kidding").then(res => res.json()),
        fetch("/animals?type=Goat").then(res => res.json())
    ])
        .then(([prospects, goats]) => fillKidding(prospects, goats))
        .catch(error => console.error(error));
}

function makeParent(role, goat) {
    const fig = document.createElement("figure");
    if (goat) {
        const img = document.createElement("img");
        img.src = `/animal-photos/${goat.photo}`;
        img.alt = goat.name;
        fig.appendChild(img);
    } else {
        const empty = document.createElement("div");
        empty.className = "noPhoto";
        empty.textContent = "No photo";
        fig.appendChild(empty);
    }
    const cap = document.createElement("figcaption");
    const r = document.createElement("span");
    r.className = "parentRole";
    r.textContent = `${role}: `;
    cap.appendChild(r);
    cap.appendChild(document.createTextNode(goat ? goat.name : "Unknown"));
    fig.appendChild(cap);
    return fig;
}

function fillKidding(prospects, goats) {
    const container = document.getElementById("kiddingContainer");
    container.innerHTML = "";

    if (prospects.length === 0) {
        container.appendChild(makeLine("animalEmpty", "No kid prospects listed yet."));
        return;
    }

    const byId = new Map(goats.map(g => [String(g.id), g]));

    // soonest due date first (YYYY-MM-DD strings sort correctly as text)
    prospects.sort((a, b) => a.dueDate.localeCompare(b.dueDate));

    prospects.forEach(p => {
        const sire = byId.get(String(p.sireId));
        const dam = byId.get(String(p.damId));

        const card = document.createElement("div");
        card.className = "animalCard";

        const photos = document.createElement("div");
        photos.className = "parentPhotos";
        photos.appendChild(makeParent("Sire", sire));
        photos.appendChild(makeParent("Dam", dam));
        card.appendChild(photos);

        const info = document.createElement("div");
        info.className = "animalInfo";
        const title = `${sire ? sire.name : "Unknown"} × ${dam ? dam.name : "Unknown"}`;
        info.appendChild(makeLine("animalName", title));
        info.appendChild(makeLine("animalDetail", `Due: ${formatDate(p.dueDate)}`));

        const reserveBtn = document.createElement("button");
        reserveBtn.className = "reserveBtn";
        reserveBtn.textContent = "Request reservation";
        reserveBtn.onclick = () => openReserveDialog(p.id, title);
        info.appendChild(reserveBtn);

        if (kiddingAdmin) {
            const deleteBtn = document.createElement("button");
            deleteBtn.className = "deleteBtn";
            deleteBtn.textContent = "Delete";
            deleteBtn.onclick = () => deleteProspect(p.id);
            info.appendChild(deleteBtn);
        }

        card.appendChild(info);
        container.appendChild(card);
    });
}

function deleteProspect(id) {
    if (!confirm("Delete this prospect?")) return;

    fetch(`/kidding/${id}`, { method: "DELETE" })
        .then(res => res.json())
        .then(() => renderKidding())
        .catch(error => console.error(error));
}

/* ---------- reservation pop-up ---------- */

let reservingId = null;

function getReserveDialog() {
    let dialog = document.getElementById("reserveDialog");
    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.id = "reserveDialog";
    dialog.className = "siteDialog";
    dialog.innerHTML = `
        <form id="reserveForm">
            <h2>Request a reservation</h2>
            <p id="reserveFor"></p>
            <div class="field">
                <label for="reserveName">Name</label>
                <input type="text" id="reserveName" maxlength="100" autocomplete="name" required />
            </div>
            <div class="field">
                <label for="reserveEmail">Email</label>
                <input type="email" id="reserveEmail" maxlength="254" autocomplete="email" required />
            </div>
            <div class="field">
                <label for="reservePhone">Phone</label>
                <input type="tel" id="reservePhone" maxlength="25" autocomplete="tel" required />
            </div>
            <div class="honeypot" aria-hidden="true">
                <label for="reserveWebsite">Leave this field empty</label>
                <input type="text" id="reserveWebsite" tabindex="-1" autocomplete="off" />
            </div>
            <p class="dialogError" id="reserveError" role="alert" hidden></p>
            <p class="dialogSuccess" id="reserveSuccess" role="status" hidden>
                Thanks! Your request was sent and we'll be in touch soon.
            </p>
            <div class="dialogActions">
                <button type="button" class="secondary" id="reserveCancel">Cancel</button>
                <button type="submit" class="primary" id="reserveSend">Send request</button>
            </div>
        </form>`;
    document.body.appendChild(dialog);

    dialog.querySelector("#reserveCancel").onclick = () => dialog.close();
    dialog.querySelector("#reserveForm").addEventListener("submit", sendReservation);
    return dialog;
}

function openReserveDialog(id, title) {
    const dialog = getReserveDialog();
    reservingId = id;

    dialog.querySelector("#reserveFor").textContent = `Kids from ${title}`;
    dialog.querySelector("#reserveError").hidden = true;
    dialog.querySelector("#reserveSuccess").hidden = true;
    dialog.querySelector("#reserveSend").hidden = false;
    dialog.querySelector("#reserveSend").disabled = false;
    dialog.querySelector("#reserveCancel").textContent = "Cancel";
    dialog.querySelector("#reserveForm").reset();

    dialog.showModal();
}

function sendReservation(e) {
    e.preventDefault();
    const dialog = document.getElementById("reserveDialog");
    const errorBox = dialog.querySelector("#reserveError");
    const sendBtn = dialog.querySelector("#reserveSend");

    errorBox.hidden = true;
    sendBtn.disabled = true;

    fetch(`/kidding/${reservingId}/reserve`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            name: dialog.querySelector("#reserveName").value,
            email: dialog.querySelector("#reserveEmail").value,
            phone: dialog.querySelector("#reservePhone").value,
            website: dialog.querySelector("#reserveWebsite").value
        })
    })
        .then(res => res.json().then(data => ({ ok: res.ok, data })))
        .then(({ ok, data }) => {
            if (!ok) throw new Error(data.message || "Could not send your request.");
            dialog.querySelector("#reserveSuccess").hidden = false;
            sendBtn.hidden = true;
            dialog.querySelector("#reserveCancel").textContent = "Close";
        })
        .catch(error => {
            errorBox.textContent = error.message;
            errorBox.hidden = false;
            sendBtn.disabled = false;
        });
}

/* ---------- add page ---------- */

function fillSelect(select, goats, placeholder) {
    select.innerHTML = "";
    const first = document.createElement("option");
    first.value = "";
    first.textContent = goats.length ? placeholder : "No goats of this sex found";
    select.appendChild(first);
    goats.forEach(g => {
        const opt = document.createElement("option");
        opt.value = g.id;
        opt.textContent = g.name;
        select.appendChild(opt);
    });
}

function setupForm() {
    const form = document.getElementById("kiddingForm");
    const errorBox = document.getElementById("formError");

    fetch("/animals?type=Goat")
        .then(res => res.json())
        .then(goats => {
            fillSelect(document.getElementById("sire"),
                goats.filter(g => g.sex === "Male"), "Choose a buck");
            fillSelect(document.getElementById("dam"),
                goats.filter(g => g.sex === "Female"), "Choose a doe");
        })
        .catch(error => console.error(error));

    form.addEventListener("submit", e => {
        e.preventDefault();
        errorBox.hidden = true;

        const body = {
            sireId: form.sireId.value,
            damId: form.damId.value,
            dueDate: form.dueDate.value
        };

        fetch("/kidding", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(body)
        })
            .then(res => res.json().then(data => ({ ok: res.ok, data })))
            .then(({ ok, data }) => {
                if (!ok) throw new Error(data.message || "Could not save the prospect.");
                window.location.href = "goatKidding.html";
            })
            .catch(error => {
                errorBox.textContent = error.message;
                errorBox.hidden = false;
            });
    });
}

/* ---------- start-up ---------- */

fetch("/login-status")
    .then(res => res.json())
    .then(data => {
        kiddingAdmin = data.loggedIn;

        if (document.getElementById("kiddingContainer")) {
            document.getElementById("kiddingActions").hidden = !kiddingAdmin;
            renderKidding();
        }
        if (document.getElementById("kiddingForm")) {
            if (!kiddingAdmin) {
                window.location.href = "goatKidding.html"; // not an admin: send back
                return;
            }
            setupForm();
        }
    })
    .catch(error => console.error(error));
