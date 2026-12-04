let admin = false;

fetch("/login-status")
    .then(res => res.json())
    .then(data => {
        admin = data.loggedIn;

        const actions = document.getElementById("addAnimalActions");

        if (actions) {
            actions.hidden = !admin;

            const link = actions.querySelector("a");

            if (link) {
                link.href =
                    `addAnimal.html?type=${encodeURIComponent(document.body.dataset.type)}`;
            }
        }

        if (document.getElementById("animalContainer")) {
            renderAnimals();
        }
    })
    .catch(error => console.error("Login status error:", error));

function renderAnimals() {
    const type = document.body.dataset.type;

    fetch(`/animals?type=${encodeURIComponent(type)}`)
        .then(res => {
            if (!res.ok) throw new Error("Could not load animals");
            return res.json();
        })
        .then(animals => fillAnimals(animals))
        .catch(error => console.error(error));
}

// Avoid timezone shifts when formatting birthdays.
function formatBirthday(str) {
    const [year, month, day] = str.split("-").map(Number);

    return new Date(year, month - 1, day).toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric"
    });
}

function makeLine(className, text) {
    const p = document.createElement("p");
    p.className = className;
    p.textContent = text;
    return p;
}

/* ---------- Animal cards ---------- */

function fillAnimals(animals) {
    const container = document.getElementById("animalContainer");

    container.innerHTML = "";

    if (animals.length === 0) {
        container.appendChild(
            makeLine("animalEmpty", "No animals listed yet.")
        );
        return;
    }

    animals.sort((a, b) => a.createdAt - b.createdAt);

    animals.forEach(animal => {
        const card = document.createElement("div");
        card.className = "animalCard";

        const img = document.createElement("img");
        img.className = "animalPhoto";
        img.src = `/animal-photos/${encodeURIComponent(animal.photo)}`;
        img.alt = animal.name;

        card.appendChild(img);

        const info = document.createElement("div");
        info.className = "animalInfo";

        info.appendChild(makeLine("animalName", animal.name));

        info.appendChild(
            makeLine("animalDetail", `Born: ${formatBirthday(animal.birthday)}`)
        );

        if (animal.sex) {
            info.appendChild(
                makeLine("animalDetail", `Sex: ${animal.sex}`)
            );
        }

        info.appendChild(
            makeLine("animalDetail", `Color: ${animal.color}`)
        );

        // Status and Details button appear beside each other.
        const statusRow = document.createElement("div");
        statusRow.className = "animalStatusRow";

        const status = makeLine("animalStatus", animal.status);
        status.dataset.status = animal.status;

        statusRow.appendChild(status);

        const detailsBtn = document.createElement("button");
        detailsBtn.className = "detailsBtn";
        detailsBtn.textContent = "Details";
        detailsBtn.type = "button";

        detailsBtn.onclick = () => openDetailsDialog(animal);

        statusRow.appendChild(detailsBtn);
        info.appendChild(statusRow);

        if (admin) {
            const editBtn = document.createElement("button");

            editBtn.className = "editBtn";
            editBtn.textContent = "Edit";
            editBtn.type = "button";
            editBtn.onclick = () => openEditDialog(animal);

            info.appendChild(editBtn);

            const deleteBtn = document.createElement("button");

            deleteBtn.className = "deleteBtn";
            deleteBtn.textContent = "Delete";
            deleteBtn.type = "button";
            deleteBtn.onclick = () => deleteAnimal(animal.id, animal.name);

            info.appendChild(deleteBtn);
        }

        card.appendChild(info);
        container.appendChild(card);
    });
}

/* ---------- Animal details popup ---------- */

function getDetailsDialog() {
    let dialog = document.getElementById("detailsDialog");

    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.id = "detailsDialog";
    dialog.className = "siteDialog";

    dialog.innerHTML = `
        <div class="detailsDialogContent">
            <h2 id="detailsTitle">Animal Details</h2>

            <p id="detailsText"></p>

            <div class="dialogActions">
                <button
                    type="button"
                    class="primary"
                    id="detailsClose"
                >
                    Close
                </button>
            </div>
        </div>
    `;

    document.body.appendChild(dialog);

    dialog.querySelector("#detailsClose").onclick = () => {
        dialog.close();
    };

    return dialog;
}

function openDetailsDialog(animal) {
    const dialog = getDetailsDialog();

    dialog.querySelector("#detailsTitle").textContent =
        `${animal.name} - Details`;

    const detailsText = dialog.querySelector("#detailsText");

    detailsText.textContent =
        animal.details && animal.details.trim()
            ? animal.details
            : "No additional details available for this animal.";

    dialog.showModal();
}

/* ---------- Delete animal ---------- */

function deleteAnimal(id, name) {
    if (!confirm(`Delete ${name}?`)) return;

    fetch(`/animals/${id}`, {
        method: "DELETE"
    })
        .then(res => res.json())
        .then(data => {
            console.log(data.message);
            renderAnimals();
        })
        .catch(error => console.error(error));
}

/* ---------- Edit animal popup ---------- */

let editingId = null;
let currentPreviewUrl = null;

function getEditDialog() {
    let dialog = document.getElementById("editDialog");

    if (dialog) return dialog;

    dialog = document.createElement("dialog");
    dialog.id = "editDialog";
    dialog.className = "siteDialog";

    dialog.innerHTML = `
        <form id="editForm">

            <h2>Edit Animal</h2>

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

            <div class="field">
                <label for="editDetails">Animal Details</label>
                <textarea
                    id="editDetails"
                    rows="5"
                    maxlength="5000"
                    placeholder="Enter additional information about this animal..."
                ></textarea>
            </div>

            <div class="field">
                <label for="editPhoto">Animal Picture</label>

                <img
                    id="editPhotoPreview"
                    class="editPhotoPreview"
                    alt="Current animal picture"
                />

                <input
                    type="file"
                    id="editPhoto"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                />

                <small>
                    Select a new picture to replace the current one.
                    Leave empty to keep the existing picture.
                    Maximum size: 5 MB.
                </small>
            </div>

            <p class="dialogError" id="editError" role="alert" hidden></p>

            <div class="dialogActions">
                <button
                    type="button"
                    class="secondary"
                    id="editCancel"
                >
                    Cancel
                </button>

                <button
                    type="submit"
                    class="primary"
                    id="editSave"
                >
                    Save Changes
                </button>
            </div>

        </form>
    `;

    document.body.appendChild(dialog);

    dialog.querySelector("#editCancel").onclick = () => {
        dialog.close();
    };

    dialog.querySelector("#editForm")
        .addEventListener("submit", saveEdit);

    dialog.querySelector("#editPhoto")
        .addEventListener("change", function () {
            const file = this.files[0];

            if (!file) return;

            const preview = dialog.querySelector("#editPhotoPreview");

            if (currentPreviewUrl) {
                URL.revokeObjectURL(currentPreviewUrl);
            }

            currentPreviewUrl = URL.createObjectURL(file);
            preview.src = currentPreviewUrl;
        });

    dialog.addEventListener("close", () => {
        if (currentPreviewUrl) {
            URL.revokeObjectURL(currentPreviewUrl);
            currentPreviewUrl = null;
        }
    });

    return dialog;
}

function openEditDialog(animal) {
    const dialog = getEditDialog();

    editingId = animal.id;

    if (currentPreviewUrl) {
        URL.revokeObjectURL(currentPreviewUrl);
        currentPreviewUrl = null;
    }

    dialog.querySelector("#editName").value = animal.name;
    dialog.querySelector("#editBirthday").value = animal.birthday;
    dialog.querySelector("#editSex").value = animal.sex || "";
    dialog.querySelector("#editColor").value = animal.color;
    dialog.querySelector("#editStatus").value = animal.status;
    dialog.querySelector("#editDetails").value = animal.details || "";

    dialog.querySelector("#editPhoto").value = "";

    dialog.querySelector("#editPhotoPreview").src =
        `/animal-photos/${encodeURIComponent(animal.photo)}`;

    dialog.querySelector("#editError").hidden = true;

    dialog.showModal();
}

/* ---------- Save animal edits ---------- */

function saveEdit(e) {
    e.preventDefault();

    const dialog = document.getElementById("editDialog");
    const errorBox = dialog.querySelector("#editError");
    const saveBtn = dialog.querySelector("#editSave");

    const formData = new FormData();

    formData.append(
        "name",
        dialog.querySelector("#editName").value
    );

    formData.append(
        "birthday",
        dialog.querySelector("#editBirthday").value
    );

    formData.append(
        "sex",
        dialog.querySelector("#editSex").value
    );

    formData.append(
        "color",
        dialog.querySelector("#editColor").value
    );

    formData.append(
        "status",
        dialog.querySelector("#editStatus").value
    );

    formData.append(
        "details",
        dialog.querySelector("#editDetails").value
    );

    const photo = dialog.querySelector("#editPhoto").files[0];

    if (photo) {
        if (photo.size > 5 * 1024 * 1024) {
            errorBox.textContent = "Photo must be smaller than 5 MB.";
            errorBox.hidden = false;
            return;
        }

        formData.append("photo", photo);
    }

    errorBox.hidden = true;
    saveBtn.disabled = true;

    fetch(`/animals/${editingId}`, {
        method: "PUT",
        body: formData
    })
        .then(async res => {
            const data = await res.json();

            if (!res.ok) {
                throw new Error(
                    data.message || "Could not save changes."
                );
            }

            return data;
        })
        .then(() => {
            dialog.close();
            renderAnimals();
        })
        .catch(error => {
            errorBox.textContent = error.message;
            errorBox.hidden = false;
        })
        .finally(() => {
            saveBtn.disabled = false;
        });
}
