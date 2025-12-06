// NEWS SCROLLING
const newsSection = document.getElementById("news-section");
// Duplicate news items for smooth infinite scroll
newsSection.innerHTML += newsSection.innerHTML;

// BUTTON REDIRECT
document.getElementById("scoreBtn").addEventListener("click", function(){
    window.location.href = "dashboard2.html"; // redirect to next dashboard
});
