/* ==========================================================================
   Kt Docs — Site Script
   ========================================================================== */
(function () {
  var toggle = document.querySelector(".nav-toggle");
  var topNav = document.getElementById("top-nav");
  var sidebar = document.getElementById("sidebar");

  if (toggle && topNav) {
    toggle.addEventListener("click", function () {
      var open = topNav.classList.contains("open");
      topNav.classList.toggle("open");
      toggle.setAttribute("aria-expanded", String(!open));
    });
  }

  // Highlight active nav link based on current path
  var links = document.querySelectorAll(".nav-link");
  var currentPath = window.location.pathname;
  links.forEach(function (link) {
    var href = link.getAttribute("href");
    if (href && currentPath === href) {
      link.classList.add("nav-link--active");
    } else if (href !== "/Kt/") {
      link.classList.remove("nav-link--active");
    }
  });

  // Close mobile sidebar/nav on link click
  links.forEach(function (link) {
    link.addEventListener("click", function () {
      if (topNav) topNav.classList.remove("open");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    });
  });
})();
