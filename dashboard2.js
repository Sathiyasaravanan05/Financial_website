const part1 = document.getElementById("part1");
const part2 = document.getElementById("part2");
const next1 = document.getElementById("next1");
const next2 = document.getElementById("next2");

// Show part2 on next1 click
next1.addEventListener("click", () => {
    const name = document.getElementById("name").value;
    const age = document.getElementById("age").value;
    const workStatus = document.getElementById("workStatus").value;

    if(name && age && workStatus){
        part1.style.display = "none";
        part2.style.display = "block";
        part2.style.animation = "fadeIn 0.8s ease-out";
    } else {
        alert("Please fill all fields in Part 1.");
    }
});

// Redirect on part2 next
next2.addEventListener("click", () => {
    const income = document.getElementById("income").value;
    const savings = document.getElementById("savings").value;
    const expenses = document.getElementById("expenses").value;
    const investments = document.getElementById("investments").value;

    if(income && savings && expenses && investments){
        window.location.href = "dashboard3.html"; // redirect to next dashboard
    } else {
        alert("Please fill all fields in Part 2.");
    }
});
