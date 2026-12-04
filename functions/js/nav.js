fetch("/login-status")
    .then(res => res.json())
    .then(data => showAdminNav(data.loggedIn))
    .catch(error => console.error(error));

function showAdminNav(loggedIn) {
    setDisplay("addAnimal", loggedIn ? "block" : "none");
    setDisplay("adminLogout", loggedIn ? "block" : "none");
    setDisplay("adminLogin", loggedIn ? "none" : "block");
}

// skips any element that doesn't exist on the current page instead of throwing an error
function setDisplay(id, value) {
    const el = document.getElementById(id);
    if (el) {
        el.style.display = value;
    }
}