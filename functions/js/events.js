let admin = false;

fetch("/login-status")
    .then(res => res.json())
    .then(data => {
        admin = data.loggedIn;
        displayAdmin(admin);
        renderGoats(admin);
    });

function renderGoats(admin) {
    fetch("/goats")
        .then(res => res.json())
        .then(data => fillGoats(data, admin))
        .catch(error => console.error(error));
}

// "2025-03-14" -> "March 14, 2025" (avoids the timezone shift that new Date("2025-03-14") causes)
function formatBirthday(str) {
    const [year, month, day] = str.split("-").map(Number);
    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
        year: "numeric", month: "long", day: "numeric"
    });
}

function makeLine(className, text) {
    const p = document.createElement("p");
    p.className = className;
    p.textContent = text;   // textContent, not innerHTML, so entered text can't inject HTML
    return p;
}

function fillGoats(goats, admin) {
    const container = document.getElementById("eventContainer");
    container.innerHTML = "";

    goats.sort((a, b) => a.name.localeCompare(b.name));

    goats.forEach((goat) => {
        const goatDiv = document.createElement("div");
        goatDiv.className = "event";

        goatDiv.appendChild(makeLine("eventsName", goat.name));
        goatDiv.appendChild(makeLine("eventsDate", `Born: ${formatBirthday(goat.birthday)}`));
        goatDiv.appendChild(makeLine("eventsLocation", `Color: ${goat.color}`));
        goatDiv.appendChild(makeLine("eventsDescription", `Status: ${goat.status}`));

        if (admin) {
            const deleteBtn = document.createElement("button");
            deleteBtn.className = "deleteBtn";
            deleteBtn.textContent = "Delete";
            deleteBtn.onclick = () => deleteGoat(goat.id, goat.name);
            goatDiv.appendChild(deleteBtn);
        }

        container.appendChild(goatDiv);
    });
}

function displayAdmin(loginStatus) {
    if (loginStatus) {
        document.getElementById("schedule").style.display = "block";
        document.getElementById("adminLogout").style.display = "block";
        document.getElementById("adminLogin").style.display = "none";
    } else {
        document.getElementById("schedule").style.display = "none";
        document.getElementById("adminLogout").style.display = "none";
        document.getElementById("adminLogin").style.display = "block";
    }
}

function deleteGoat(id, name) {
    if (!confirm(`Delete ${name}?`)) return;

    fetch(`/goats/${id}`, { method: "DELETE" })
        .then(response => response.json())
        .then(data => {
            console.log(data.message);
            renderGoats(admin);
        })
        .catch(error => console.error(error));
}