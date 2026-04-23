document.addEventListener("DOMContentLoaded", () => {
  const container = document.querySelector(".notification-list");
  const filterType = document.getElementById("filterType");
  const filterStatus = document.getElementById("filterStatus");
  const searchInput = document.getElementById("searchInput");

  function snoozeNotification(notificationId) {
    // TODO: Connect this stub to a backend endpoint and persist the snooze duration.
    console.log("Snooze requested for notification:", notificationId);
    window.alert("Snooze is still under construction.");
  }

  fetch("http://localhost:3000/notifications")
    .then((res) => res.json())
    .then((notifications) => {
      function filterNotifications() {
        // TODO: Add pagination once the notifications feed grows beyond a single screen.
        const severityFilter = filterType.value;
        const statusFilter = filterStatus.value;
        const searchTerm = searchInput.value.toLowerCase().trim();

        const filteredNotifications = notifications.filter((notif) => {
          const matchesSeverity =
            severityFilter === "ALL" || notif.severity === severityFilter;
          const matchesStatus =
            statusFilter === "ALL" || notif.status === statusFilter;
          const matchesSearch = notif.title.toLowerCase().includes(searchTerm);

          return matchesSeverity && matchesStatus && matchesSearch;
        });

        container.innerHTML = "";
        filteredNotifications.forEach((notif) => {
          const card = document.createElement("div");
          card.classList.add("notification-card", notif.severity);

          let icon = "";
          let iconColor = "";

          switch (notif.severity) {
            case "P":
              icon = `<i class="fa fa-check-circle"></i>`;
              iconColor = "green";
              break;
            case "L":
              icon = `<i class="fa fa-exclamation-circle"></i>`;
              iconColor = "lightorange";
              break;
            case "M":
              icon = `<i class="fa fa-exclamation-triangle"></i>`;
              iconColor = "orange";
              break;
            case "H":
              icon = `<i class="fa fa-times-circle"></i>`;
              iconColor = "red";
              break;
          }

          card.innerHTML = `
      <div class="icon" style="color: ${iconColor};">${icon}</div>
      <div class="content">
        <h3>${notif.title}</h3>
        <p>${notif.description}</p>
        <span class="timestamp">🕒 ${notif.timestamp}</span>
        <button class="snooze-btn" data-id="${notif.id ?? ""}" type="button">Snooze</button>
      </div>
    `;

          container.appendChild(card);
        });

        container.querySelectorAll(".snooze-btn").forEach((button) => {
          button.addEventListener("click", () => {
            snoozeNotification(button.dataset.id);
          });
        });
      }

      filterType.addEventListener("change", filterNotifications);
      filterStatus.addEventListener("change", filterNotifications);
      searchInput.addEventListener("input", filterNotifications);

      filterNotifications();
    })
    .catch((err) => {
      console.error("فشل في تحميل التنبيهات:", err);
    });
});
