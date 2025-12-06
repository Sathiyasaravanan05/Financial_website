// dashboard3.js
document.addEventListener('DOMContentLoaded', () => {
  const steps = Array.from(document.querySelectorAll('.form-step'));
  const nextButtons = Array.from(document.querySelectorAll('.next-btn'));
  const finalButton = document.querySelector('.final-btn');

  // Ensure step 1 is visible
  steps.forEach((s) => s.classList.remove('active'));
  if (steps[0]) steps[0].classList.add('active');

  // Next buttons move to next step (safeguarded)
  nextButtons.forEach((btn, idx) => {
    btn.addEventListener('click', () => {
      const currentIndex = idx; // data-step aligns with position
      // basic validation: ensure required inputs in current step are filled
      const currentStepEl = steps[currentIndex];
      const requiredFields = Array.from(currentStepEl.querySelectorAll('input[required], select[required]'));

      // If no explicit required attributes, do light validation on visible fields
      let valid = true;
      if (requiredFields.length) {
        requiredFields.forEach(f => {
          if (!f.value) valid = false;
        });
      } else {
        // check all inputs in step: if any have a value attribute needed? We'll allow empty for flexibility
        valid = true;
      }

      if (!valid) {
        alert('Please fill all required fields in this section.');
        return;
      }

      // Show next step if exists
      const nextIndex = currentIndex + 1;
      if (steps[nextIndex]) {
        steps[currentIndex].classList.remove('active');
        steps[nextIndex].classList.add('active');
        // scroll to top of container for better UX
        steps[nextIndex].scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
  });

  // Final button generates score and redirects to dashboard4
  if (finalButton) {
    finalButton.addEventListener('click', () => {
      // optional: gather data and save to localStorage for dashboard4 usage
      const formData = {};
      document.querySelectorAll('.dashboard3-container input, .dashboard3-container select').forEach(el => {
        if (el.id) formData[el.id] = el.type === 'checkbox' ? el.checked : el.value;
      });
      try {
        localStorage.setItem('financialFormData', JSON.stringify(formData));
      } catch (e) {
        // ignore storage issues
      }

      // redirect to dashboard4
      window.location.href = 'dashboard4.html';
    });
  }
});
