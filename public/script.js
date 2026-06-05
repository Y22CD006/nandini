// Session Management
let sessionId = localStorage.getItem('sessionId');
if (!sessionId) {
    sessionId = 'sess_' + Math.random().toString(36).substr(2, 9);
    localStorage.setItem('sessionId', sessionId);
}

// Cart state
let cart = [];

// Load cart from local storage if needed, or just let it start empty 
// (For simplicity, starting empty but server has pending cart state)

// DOM Elements
const cartIcon = document.getElementById('cart-icon');
const cartOverlay = document.getElementById('cart-overlay');
const closeCartBtn = document.getElementById('close-cart');
const cartItemsContainer = document.getElementById('cart-items');
const cartCount = document.getElementById('cart-count');
const cartTotal = document.getElementById('cart-total');
const orderBtn = document.getElementById('order-btn');
const successModal = document.getElementById('success-modal');
const closeModalBtn = document.getElementById('close-modal');

// Event Listeners
document.querySelectorAll('.add-to-cart').forEach(button => {
    button.addEventListener('click', () => {
        const id = button.getAttribute('data-id');
        const name = button.getAttribute('data-name');
        const price = parseFloat(button.getAttribute('data-price'));
        addToCart(id, name, price);
        
        // Brief visual feedback
        button.innerText = 'Added!';
        button.style.background = '#4cd137'; // Green
        setTimeout(() => {
            button.innerText = 'Add to Cart';
            button.style.background = ''; // Reset to default CSS
        }, 1000);
    });
});

cartIcon.addEventListener('click', toggleCart);
closeCartBtn.addEventListener('click', toggleCart);
cartOverlay.addEventListener('click', (e) => {
    if (e.target === cartOverlay) toggleCart();
});

orderBtn.addEventListener('click', async () => {
    if (cart.length > 0) {
        orderBtn.disabled = true;
        orderBtn.innerText = 'Placing...';

        try {
            const res = await fetch('/api/order', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ sessionId })
            });

            if (res.ok) {
                toggleCart();
                cart = [];
                updateCartUI();
                successModal.classList.add('active');

                // Generate new session ID for future orders
                sessionId = 'sess_' + Math.random().toString(36).substr(2, 9);
                localStorage.setItem('sessionId', sessionId);
            } else {
                alert('Error placing order.');
            }
        } catch (err) {
            console.error(err);
            alert('Network error while placing order.');
        } finally {
            orderBtn.disabled = false;
            orderBtn.innerText = 'Order Now';
        }
    }
});

closeModalBtn.addEventListener('click', () => {
    successModal.classList.remove('active');
});

// Functions
function toggleCart() {
    cartOverlay.classList.toggle('active');
}

async function syncCartToServer() {
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    try {
        await fetch('/api/cart', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sessionId, items: cart, total })
        });
    } catch(e) {
        console.error('Failed to sync cart:', e);
    }
}

function addToCart(id, name, price) {
    const existingItem = cart.find(item => item.id === id);
    if (existingItem) {
        existingItem.quantity += 1;
    } else {
        cart.push({ id, name, price, quantity: 1 });
    }
    updateCartUI();
    syncCartToServer();
    // Open cart to show user what happened
    if (!cartOverlay.classList.contains('active')) {
        toggleCart();
    }
}

window.updateQuantity = function(id, change) {
    const itemIndex = cart.findIndex(item => item.id === id);
    if (itemIndex > -1) {
        cart[itemIndex].quantity += change;
        if (cart[itemIndex].quantity <= 0) {
            cart.splice(itemIndex, 1);
        }
        updateCartUI();
        syncCartToServer();
    }
};

window.removeFromCart = function(id) {
    cart = cart.filter(item => item.id !== id);
    updateCartUI();
    syncCartToServer();
};

function updateCartUI() {
    // Update count
    const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);
    cartCount.innerText = totalItems;

    // Update items display
    cartItemsContainer.innerHTML = '';
    
    if (cart.length === 0) {
        cartItemsContainer.innerHTML = '<div class="empty-cart">Your cart is empty 😢</div>';
        orderBtn.disabled = true;
    } else {
        orderBtn.disabled = false;
        cart.forEach(item => {
            const itemElement = document.createElement('div');
            itemElement.className = 'cart-item';
            itemElement.innerHTML = `
                <div class="item-details">
                    <h4>${item.name}</h4>
                    <div>₹${item.price} x ${item.quantity} = <strong>₹${item.price * item.quantity}</strong></div>
                </div>
                <div class="item-controls">
                    <button class="qty-btn" onclick="updateQuantity('${item.id}', -1)">-</button>
                    <span>${item.quantity}</span>
                    <button class="qty-btn" onclick="updateQuantity('${item.id}', 1)">+</button>
                    <button class="remove-btn" onclick="removeFromCart('${item.id}')">🗑️</button>
                </div>
            `;
            cartItemsContainer.appendChild(itemElement);
        });
    }

    // Update total
    const total = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
    cartTotal.innerText = `₹${total}`;
}

// Initial UI setup
updateCartUI();
