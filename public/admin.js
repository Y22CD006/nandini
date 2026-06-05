const loginView = document.getElementById('login-view');
const dashboard = document.getElementById('dashboard');
const loginBtn = document.getElementById('login-btn');
const usernameInput = document.getElementById('username');
const passwordInput = document.getElementById('password');
const loginError = document.getElementById('login-error');
const ordersList = document.getElementById('orders-list');
const tabCompleted = document.getElementById('tab-completed');
const tabPending = document.getElementById('tab-pending');

let authHeader = '';
let allOrders = [];
let currentTab = 'completed';

loginBtn.addEventListener('click', async () => {
    const user = usernameInput.value;
    const pass = passwordInput.value;
    authHeader = 'Basic ' + btoa(user + ':' + pass);

    try {
        loginBtn.innerText = 'Logging in...';
        const res = await fetch('/api/admin/orders', {
            headers: { 'Authorization': authHeader }
        });
        
        if (res.ok) {
            const data = await res.json();
            allOrders = data.orders;
            loginView.style.display = 'none';
            dashboard.style.display = 'block';
            renderOrders();
        } else {
            loginError.style.display = 'block';
        }
    } catch (err) {
        console.error(err);
        alert('Network error');
    } finally {
        loginBtn.innerText = 'Login';
    }
});

tabCompleted.addEventListener('click', () => {
    currentTab = 'completed';
    tabCompleted.classList.add('active');
    tabPending.classList.remove('active');
    renderOrders();
});

tabPending.addEventListener('click', () => {
    currentTab = 'pending';
    tabPending.classList.add('active');
    tabCompleted.classList.remove('active');
    renderOrders();
});

function renderOrders() {
    ordersList.innerHTML = '';
    const filtered = allOrders.filter(o => o.status === currentTab);
    
    if (filtered.length === 0) {
        ordersList.innerHTML = '<p>No orders found.</p>';
        return;
    }

    filtered.forEach(order => {
        let itemsHtml = '<ul>';
        if (order.items && Array.isArray(order.items)) {
            order.items.forEach(item => {
                itemsHtml += `<li>${item.name} x ${item.quantity} (₹${item.price * item.quantity})</li>`;
            });
        }
        itemsHtml += '</ul>';

        const date = new Date(order.updated_at).toLocaleString();

        const card = document.createElement('div');
        card.className = 'order-card';
        card.innerHTML = `
            <div style="display: flex; justify-content: space-between; margin-bottom: 1rem;">
                <h3>Order #${order.id} <span class="status ${order.status}">${order.status.toUpperCase()}</span></h3>
                <span style="color: #666">${date}</span>
            </div>
            <div><strong>Session:</strong> ${order.session_id}</div>
            <div style="margin: 1rem 0;">
                <strong>Items:</strong>
                ${itemsHtml}
            </div>
            <div style="font-size: 1.2rem; font-weight: bold;">Total: ₹${order.total}</div>
        `;
        ordersList.appendChild(card);
    });
}
