let admin = false;

fetch("/login-status")
    .then(res => res.json())
    .then(data => {
        admin = data.loggedIn;

        // NEW: show the Add Animal button for admins, preselecting this page's type
        const actions = document.getElementById("addAnimalActions");
        if (actions) {
            actions.hidden = !admin;
            actions.querySelector("a").href =
                `addAnimal.html?type=${encodeURIComponent(document.body.dataset.type)}`;
        }

        if (document.getElementById("animalContainer")) {
            renderAnimals();
        }
    });

function renderAnimals() {
    const type = document.body.dataset.type;

    fetch(`/animals?type=${encodeURIComponent(type)}`)
        .then(res => res.json())
        .then(animals => fillAnimals(animals))
        .catch(error => console.error(error));
}

// "2025-03-14" -> "March 14, 2025" (avoids the timezone shift of new Date("2025-03-14"))
function formatBirthday(str) {
    const [year, month, day] = str.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric"
    });
}

function makeLine(className, text) {
    const p = document.createElement("p");
    p.className = className;
    p.textContent = text;   // textContent so entered text can't inject HTML
    return p;
}

function fillAnimals(animals) {
    const container = document.getElementById("animalContainer");
    container.innerHTML = "";

    if (animals.length === 0) {
        container.appendChild(makeLine("animalEmpty", "No animals listed yet."));
        return;
    }

    // oldest first, so newly added animals appear at the end (left to right)
    animals.sort((a, b) => a.createdAt - b.createdAt);

    animals.forEach((animal) => {
        const card = document.createElement("div");
        card.className = "animalCard";

        const img = document.createElement("img");
        img.className = "animalPhoto";
        img.src = `/animal-photos/${animal.photo}`;
        img.alt = animal.name;
        card.appendChild(img);

        const info = document.createElement("div");
        info.className = "animalInfo";
        info.appendChild(makeLine("animalName", animal.name));
        info.appendChild(makeLine("animalDetail", `Born: ${formatBirthday(animal.birthday)}`));
        if (animal.sex) {
            info.appendChild(makeLine("animalDetail", `Sex: ${animal.sex}`));
        }
        info.appendChild(makeLine("animalDetail", `Color: ${animal.color}`));

        const status = makeLine("animalStatus", animal.status);
        status.dataset.status = animal.status;
        info.appendChild(status);

        if (admin) {
            const editBtn = document.createElement("button");
            editBtn.className = "editBtn";
            editBtn.textContent = "Edit";
            editBtn.onclick = () => openEditDialog(animal);
            info.appendChild(editBtn);

            const deleteBtn = document.createElement("button");
            deleteBtn.className = "deleteBtn";
            deleteBtn.textContent = "Delete";
            deleteBtn.onclick = () => deleteAnimal(animal.id, animal.name);
            info.appendChild(deleteBtn);
        }

        card.appendChild(info);
        container.appendChild(card);
    });
}

function deleteAnimal(id, name) {
    if (!confirm(`Delete ${name}?`)) return;

    fetch(`/animals/${id}`, { method: "DELETE" })
        .then(res => res.json())
        .then(data => {
            console.log(data.message);
            renderAnimals();
        })
        .catch(error => console.error(error));
}

/* ---------- edit pop-up ---------- */

let editingId = null;

function getEditDialog() {
    let dialog = document.getElementById("editDialog");
    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.id = "editDialog";
    dialog.className = "siteDialog";
    dialog.innerHTML = `
        <form id="editForm">
            <h2>Edit animal</h2>
            <div class="field">
                <label for="editName">Name</label>
                <input type="text" id="editName" required />
            </div>
            <div class="field">
                <label for="editBirthday">Birthday</label>
                <input type="date" id="editBirthday" required />
            </div>
            <div class="field">
                <label for="editSex">Sex</label>
                <select id="editSex" required>
                    <option value="" disabled>Choose...</option>
                    <option value="Female">Female</option>
                    <option value="Male">Male</option>
                </select>
            </div>
            <div class="field">
                <label for="editColor">Color</label>
                <input type="text" id="editColor" required />
            </div>
            <div class="field">
                <label for="editStatus">Availability</label>
                <select id="editStatus" required>
                    <option value="Available">Available</option>
                    <option value="Reserved">Reserved</option>
                    <option value="Sold">Sold</option>
                    <option value="Not for sale">Not for sale</option>
                </select>
            </div>
            <p class="dialogError" id="editError" role="alert" hidden></p>
            <div class="dialogActions">
                <button type="button" class="secondary" id="editCancel">Cancel</button>
                <button type="submit" class="primary" id="editSave">Save changes</button>
            </div>
        </form>`;
    document.body.appendChild(dialog);

    dialog.querySelector("#editCancel").onclick = () => dialog.close();
    dialog.querySelector("#editForm").addEventListener("submit", saveEdit);
    return dialog;
}

function openEditDialog(animal) {
    const dialog = getEditDialog();
    editingId = animal.id;

    dialog.querySelector("#editName").value = animal.name;
    dialog.querySelector("#editBirthday").value = animal.birthday;
    dialog.querySelector("#editSex").value = animal.sex || "";
    dialog.querySelector("#editColor").value = animal.color;
    dialog.querySelector("#editStatus").value = animal.status;
    dialog.querySelector("#editError").hidden = true;

    dialog.showModal();
}

function saveEdit(e) {
    e.preventDefault();
    const dialog = document.getElementById("editDialog");
    const errorBox = dialog.querySelector("#editError");
    const saveBtn = dialog.querySelector("#editSave");

    const body = {
        name: dialog.querySelector("#editName").value,
        birthday: dialog.querySelector("#editBirthday").value,
        sex: dialog.querySelector("#editSex").value,
        color: dialog.querySelector("#editColor").value,
        status: dialog.querySelector("#editStatus").value
    };

    errorBox.hidden = true;
    saveBtn.disabled = true;

    fetch(`/animals/${editingId}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    })
        .then(res => res.json().then(data => ({ ok: res.ok, data })))
        .then(({ ok, data }) => {
            if (!ok) throw new Error(data.message || "Could not save changes.");
            dialog.close();
            renderAnimals();
        })
        .catch(error => {
            errorBox.textContent = error.message;
            errorBox.hidden = false;
        })
        .finally(() => { saveBtn.disabled = false; });
}
