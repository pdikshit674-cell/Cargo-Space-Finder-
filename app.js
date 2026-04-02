alert("JS Loaded");

// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  apiKey: "AIzaSyA15sGMhVFHQ-vHylltiPNubUdipE62nS0",
  authDomain: "cargo-app-8eaad.firebaseapp.com",
  projectId: "cargo-app-8eaad",
  storageBucket: "cargo-app-8eaad.firebasestorage.app",
  messagingSenderId: "34195559950",
  appId: "1:34195559950:web:8e899ea1c4d7e041170e5f",
  measurementId: "G-EJ1GZ4HBDD"
};

firebase.initializeApp(firebaseConfig);

function register() {

    let email = document.getElementById("email").value;
    let password = document.getElementById("password").value;
    let role = document.getElementById("role").value;

    firebase.auth().createUserWithEmailAndPassword(email, password)
    .then((userCredential) => {

        let user = userCredential.user;

        // 🔥 IMPORTANT: Firestore me save karo
        firebase.firestore().collection("users").doc(user.uid).set({
            email: email,
            role: role
        })
        .then(() => {
            alert("Registered Successfully");
        });

    })
    .catch((error) => {
        alert(error.message);
    });
}

function login() {

    let email = document.getElementById("email").value;
    let password = document.getElementById("password").value;

    firebase.auth().signInWithEmailAndPassword(email, password)
    .then((userCredential) => {

        let user = userCredential.user;

        firebase.firestore().collection("users").doc(user.uid).get()
        .then((doc) => {

            let role = doc.data().role;

            // 🔥 Separate pages
            if (role === "exporter") {
                window.location.href = "exporter.html";
            } else {
                window.location.href = "logistics.html";
            }

        });

    })
    .catch((error) => {
        alert(error.message);
    });
}
function addContainer() {

    let user = firebase.auth().currentUser;

    if (!user) {
        alert("Login first");
        return;
    }

    let route = document.getElementById("route").value;
    let space = document.getElementById("space").value;
    let price = document.getElementById("price").value;

    firebase.firestore().collection("containers").add({
        route: route,
        space: space,
        price: price,
        owner: user.uid   // 🔥 MUST
    })
    .then(() => {
        alert("Container Added");
    });
}
loadContainers();
function bookContainer(id) {
    firebase.firestore().collection("bookings").add({
        containerId: id,
        user: firebase.auth().currentUser.email
    })
    .then(() => {
        alert("Booked Successfully");
    });
}
function loadContainers() {

    firebase.firestore().collection("containers")
    .get()
    .then((snapshot) => {

        let html = "";

        snapshot.forEach((doc) => {

            let data = doc.data();

            html += `
            <div class="card fade-in">
                <p><b>Route:</b> ${data.route}</p>
                <p><b>Space:</b> ${data.space}</p>
                <p><b>Price:</b> ₹${data.price}</p>

                <button onclick="bookContainer('${doc.id}', '${data.owner || ""}')">
                    Book
                </button>
            </div>
            `;
        });

        document.getElementById("containerList").innerHTML = html;

    })
    .catch((error) => {
        console.log("Error:", error);
    });
}



// 🔥 BOOK CONTAINER
function bookContainer(containerId, ownerId) {

    let user = firebase.auth().currentUser;

    if (!user) {
        alert("Login first");
        return;
    }

    firebase.firestore().collection("bookings").add({
        containerId: containerId,
        user: user.email,
        status: "Pending",
        payment: "Unpaid",
        owner: ownerId   // 🔥 FIXED
    })
    .then(() => {
        alert("Booking Created. Wait for approval");
    })
    .catch(err => {
        console.log(err);
    });
}


// 🔥 APPROVE
function approveBooking(id) {
    firebase.firestore().collection("bookings").doc(id).update({
        status: "Approved"
    }).then(() => {
        loadBookingsForLogistics();
    });
}


// 🔥 REJECT (IMPORTANT FIX)
function rejectBooking(id) {
    firebase.firestore().collection("bookings").doc(id).update({
        status: "Rejected",
        payment: "Unpaid"   // 🔥 FIX
    }).then(() => {
        loadBookingsForLogistics();
    });
}


// 🔥 PAYMENT
function payNow(id) {

    let confirmPay = confirm("Proceed to payment?");

    if (!confirmPay) return;

    firebase.firestore().collection("bookings").doc(id).update({
        payment: "Paid"
    })
    .then(() => {
        alert("Payment Successful 💳");
        loadBookings();
    });
}
window.findBestContainer = function () {

  console.log("Find button clicked");

  let route = document.getElementById("aiRoute")?.value.toLowerCase().trim() || "";
  let space = parseInt(document.getElementById("aiSpace")?.value) || 0;
  let budget = parseInt(document.getElementById("aiBudget")?.value);

  firebase.firestore().collection("containers").get()
  .then(snapshot => {

    let matches = [];

    snapshot.forEach(doc => {
      let data = doc.data();

      let match = true;

      // 🔹 CONDITION 1: LOCATION / ROUTE
      if (route && !data.route.toLowerCase().includes(route)) {
        match = false;
      }

      // 🔹 CONDITION 2: SPACE
      if (space && parseInt(data.space) < space) {
        match = false;
      }

      // 🔹 CONDITION 3: BUDGET
      if (!isNaN(budget) && parseInt(data.price) > budget) {
        match = false;
      }

      if (match) {
        matches.push(data);
      }
    });

    // 🔴 NO RESULT
    if (matches.length === 0) {
      document.getElementById("aiResult").innerHTML = "❌ No containers found";
      return;
    }

    // 🔥 CHECK FULL INPUT (AI MODE)
    let fullInput = route && space && !isNaN(budget);

    let bestContainer = null;

    // 🔥 BEST MATCH LOGIC
    if (fullInput) {

      let bestScore = -1;

      matches.forEach(c => {

        let score = 0;

        // Route match
        if (c.route.toLowerCase().includes(route)) score += 5;

        // Space match
        if (parseInt(c.space) >= space) score += 3;

        // Budget match
        if (parseInt(c.price) <= budget) score += 2;

        // Extra: cheaper = better
        score += (1000 - parseInt(c.price)) / 100;

        if (score > bestScore) {
          bestScore = score;
          bestContainer = c;
        }
      });
    }

    // 🔥 UI OUTPUT

    let html = "";

    // ⭐ SHOW BEST ONLY WHEN FULL INPUT
    if (bestContainer) {
      html += `
       <div class="best-container">
        <div class="card best-card">
          <h3>🔥 Best Match</h3>
          <p><b>Route:</b> ${bestContainer.route}</p>
          <p><b>Space:</b> ${bestContainer.space} CBM</p>
          <p><b>Price:</b> ₹${bestContainer.price}</p>

          <button onclick="bookContainer('${bestContainer.route}', ${bestContainer.price})">
           Book Best
          </button>
        </div>
       </div>
      `;
    }

    // 📦 SHOW ALL MATCHES
    
    html += `<div class="container-grid">`;

    matches.forEach(c => {

      // best repeat na ho
      if (bestContainer && c === bestContainer) return;

      html += `
        <div class="card">
          <p><b>Route:</b> ${c.route}</p>
          <p><b>Space:</b> ${c.space} CBM</p>
          <p><b>Price:</b> ₹${c.price}</p>
          <button>Book</button>
        </div>
      `;
    });

    html += `</div>`;

    document.getElementById("aiResult").innerHTML = html;

  })
  .catch(err => {
    console.log("ERROR:", err);
  });
};
function loadBookingsForLogistics() {

  firebase.firestore().collection("bookings")
    .get()
    .then((snapshot) => {

      let html = "";

      snapshot.forEach((doc) => {

        let data = doc.data();

        html += `
        <div class="card">

          <p><b>User:</b> ${data.user}</p>
          <p><b>Container:</b> ${data.containerId}</p>
          <p><b>Status:</b> ${data.status}</p>

          <p class="${(data.payment || "Unpaid") === "Paid" ? "paid" : "unpaid"}">
            Payment: ${(data.payment || "Unpaid")}
          </p>

          ${
            data.status === "Pending"
              ? `
              <div class="action-btns">
                <button class="approve-btn" onclick="approveBooking('${doc.id}')">Approve</button>
                <button class="reject-btn" onclick="rejectBooking('${doc.id}')">Reject</button>
              </div>
              `
              : ""
          }

          ${
            data.status === "Approved"
              ? (data.payment || "Unpaid") === "Paid"
                ? `<button class="start-btn">🚚 Start Shipment</button>`
                : `<p class="waiting">⏳ Waiting for Payment</p>`
              : ""
          }

          ${
            data.status === "Rejected"
              ? `<p class="rejected">❌ Rejected</p>`
              : ""
          }

        </div>
        `;
      });

      if (html === "") {
        html = `<div class="empty">📦 No Requests</div>`;
      }

      document.getElementById("bookingList").innerHTML = html;

    })
    .catch((err) => {
      console.log(err);
    });
}
function loadBookings() {

    firebase.auth().onAuthStateChanged((user) => {

        if (!user) {
            document.getElementById("bookingList").innerHTML = "Login first";
            return;
        }

        firebase.firestore().collection("bookings")
        .where("user", "==", user.email)
        .get()
        .then((snapshot) => {

            let html = "";

            snapshot.forEach((doc) => {

                let data = doc.data();

                html += `
                <div class="card fade-in">
                    <p><b>Container:</b> ${data.containerId}</p>
                    <p><b>Status:</b> ${data.status}</p>
                    <p><b>Payment:</b> ${data.payment || "Unpaid"}</p>

                    ${
                        data.status === "Approved" && (data.payment || "Unpaid") === "Unpaid"
                         ? `<button onclick="payNow('${doc.id}')">Pay Now</button>`
                        : ""
                    }

                    ${
                        data.payment === "Paid"
                        ? `<span style="color:green;">Paid ✅</span>`
                        : ""
                    }

                    ${
                        data.status === "Rejected"
                        ? `<span style="color:red;">Rejected ❌</span>`
                        : ""
                    }

                </div>
                `;
            });

            if (html === "") {
                html = `<div class="empty">📦 No bookings yet</div>`;
            }

            document.getElementById("bookingList").innerHTML = html;

        });
    });
}
function goToSearch() {
    window.location.href = "search.html";
}

function goToAdd() {
    window.location.href = "logistics.html";
}

function goToBookings() {
    window.location.href = "bookings.html";
}

function goToLogistics() {
    window.location.href = "logistics-bookings.html";
}

function logout() {
    firebase.auth().signOut().then(() => {
        window.location.href = "index.html";
    });
}
function setupNavbar() {

    firebase.auth().onAuthStateChanged((user) => {

        if (!user) return;

        firebase.firestore().collection("users").doc(user.uid).get()
        .then((doc) => {

            let role = doc.data().role;

            let navbar = document.querySelector(".navbar");

            if (!navbar) return;

            if (role === "exporter") {
                navbar.innerHTML = `
                    <button onclick="goToExporter()">Home</button>
                    <button onclick="goToBookings()">Bookings</button>
                    <button onclick="logout()">Logout</button>
                    <button onclick="toggleDarkMode()">🌙</button>
`;
            } else {
                navbar.innerHTML = `
                    <button onclick="goToAdd()">Add</button>
                    <button onclick="goToLogistics()">Requests</button>
                    <button onclick="logout()">Logout</button>
                    <button onclick="toggleDarkMode()">🌙</button>
                `;
            }

        });

    });
}
function toggleDarkMode() {
    document.body.classList.toggle("dark");
}
function goToExporter() {
    window.location.href = "exporter.html";
}

function goToLogistics() {
    window.location.href = "logistics.html";
}

function goToRequests() {
    window.location.href = "logistics-bookings.html";
}
function toggleDarkMode() {
    document.body.classList.toggle("dark");
}
function loadMyContainers() {

    firebase.auth().onAuthStateChanged((user) => {

        if (!user) {
            document.getElementById("myContainers").innerHTML = "Login first";
            return;
        }

        firebase.firestore()
        .collection("containers")
        .where("owner", "==", user.uid)   // 🔥 IMPORTANT FILTER
        .get()
        .then((snapshot) => {

            let html = "";

            snapshot.forEach((doc) => {
                let data = doc.data();

                html += `
                <div class="card fade-in">
                    <p><b>Route:</b> ${data.route}</p>
                    <p><b>Space:</b> ${data.space}</p>
                    <p><b>Price:</b> ₹${data.price}</p>

                    <button onclick="deleteContainer('${doc.id}')">
                        Delete
                    </button>
                </div>
                `;
            });

            if (html === "") {
               html = "<p class='empty'>No containers added yet 📦</p>";
            }

            document.getElementById("myContainers").innerHTML = html;

        });
    });
}
function deleteContainer(id) {

    let confirmDelete = confirm("Delete this container?");

    if (!confirmDelete) return;

    firebase.firestore()
    .collection("containers")
    .doc(id)
    .delete()
    .then(() => {
        alert("Deleted ✅");
        loadMyContainers(); // refresh
    });
}
function goToMyContainers() {
    window.location.href = "mycontainers.html";
}
