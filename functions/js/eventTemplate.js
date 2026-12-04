fetch("/login-status")
    .then(res => res.json())
    .then(data => {
        console.log("login status:", data);
        admin = data.loggedIn;
        displayAdmin(admin);
        renderEvents(admin);
    });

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

function populateElements(){
    document.getElementById()
}