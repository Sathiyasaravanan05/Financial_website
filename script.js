// Show/hide password
const togglePass = document.getElementById("togglePassword");
const password = document.getElementById("password");

togglePass.addEventListener("click", function() {
    const type = password.getAttribute("type") === "password" ? "text" : "password";
    password.setAttribute("type", type);
});

// Simple login validation & redirect
document.getElementById("loginForm").addEventListener("submit", function(e) {
    e.preventDefault();

    let user = document.getElementById("username").value.trim();
    let pass = document.getElementById("password").value.trim();

    // Hardcoded username/password for demo
    if(user === "admin" && pass === "1234") {
        window.location.href = "dashboard.html";
    } else {
        alert("Incorrect username or password.");
    }
});
