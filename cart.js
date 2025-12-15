// Simple client-side cart for JOAT marketplace
(function(){
    const STORAGE_KEY = 'joat_cart_v1';

    function getCart() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            return raw ? JSON.parse(raw) : [];
        } catch (e) { return []; }
    }

    function saveCart(cart) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cart));
        updateCartCount();
    }

    function updateCartCount() {
        const cart = getCart();
        const count = cart.reduce((s,i)=> s + (i.qty||1), 0);
        const el = document.getElementById('cart-count');
        if (el) el.textContent = count;
    }

    function addToCart(product) {
        if (!product || !product.id) return;
        const cart = getCart();
        const idx = cart.findIndex(i => i.id === product.id);
        if (idx > -1) {
            cart[idx].qty = (cart[idx].qty || 1) + 1;
        } else {
            cart.push({ id: product.id, name: product.name, price: Number(product.price)||0, image: product.image||'', qty: 1 });
        }
        saveCart(cart);
        // small UX feedback
        if (window.alert) alert(product.name + ' added to cart');
    }

    function removeFromCart(id) {
        const cart = getCart().filter(i => i.id !== id);
        saveCart(cart);
    }

    function updateQuantity(id, qty) {
        const cart = getCart();
        const idx = cart.findIndex(i => i.id === id);
        if (idx > -1) {
            cart[idx].qty = Math.max(0, Math.floor(qty));
            if (cart[idx].qty === 0) cart.splice(idx,1);
            saveCart(cart);
        }
    }

    function clearCart() {
        saveCart([]);
    }

    function formatCurrency(n) {
        return '₦' + Number(n).toLocaleString();
    }

    // Paystack checkout handler
    function initializePaystackCheckout() {
        const checkoutBtn = document.getElementById('checkout-btn');
        if (!checkoutBtn) return;
        
        checkoutBtn.addEventListener('click', () => {
            const cart = getCart();
            if (!cart.length) {
                alert('Your cart is empty');
                return;
            }
            
            const total = cart.reduce((sum, item) => sum + (item.price * (item.qty||1)), 0);
            const email = prompt('Enter your email address for payment:');
            if (!email) return;
            
            // Paystack public key - override via window.PAYSTACK_PUBLIC_KEY
            const publicKey = 'pk_test_8b98221e314f3ae308bd20648cf6a3aa76ddbdc4';
            const key = window.PAYSTACK_PUBLIC_KEY || publicKey;
            
            // Initialize Paystack
            const handler = PaystackPop.setup({
                key: key,
                email: email,
                amount: total * 100, // Paystack uses kobo (1 Naira = 100 kobo)
                ref: 'JOAT_' + Math.floor(Math.random() * 1000000000 + 1),
                onClose: function() {
                    console.log('Payment window closed.');
                },
                onSuccess: function(response) {
                    console.log('Payment successful!', response);
                    alert('✓ Payment successful!\n\nReference: ' + response.reference + '\n\nYour order has been placed. Thank you for shopping with JOAT!');
                    clearCart();
                    renderCartPage();
                }
            });
            
            handler.openIframe();
        });
    }

    // Render cart on cart.html if present
    function renderCartPage() {
        const el = document.getElementById('cart-root');
        if (!el) return;
        const cart = getCart();
        if (!cart.length) {
            el.innerHTML = '<p style="color:var(--gray-300);">Your cart is empty.</p><p style="margin-top:12px;"><a href="index.html" class="cta-btn cta-primary">Continue Shopping</a></p>';
            updateCartCount();
            return;
        }
        let html = '<div class="cart-list">';
        let total = 0;
        cart.forEach(item => {
            const itemTotal = item.price * (item.qty||1);
            total += itemTotal;
            html += `
                <div class="cart-item">
                    <img src="${item.image}" alt="${item.name}" onerror="this.src='https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=800&q=80'">
                    <div class="cart-item-info">
                        <h4>${item.name}</h4>
                        <div class="cart-item-controls">
                            <button class="qty-decrease" data-id="${item.id}">-</button>
                            <input type="number" min="1" value="${item.qty}" data-id="${item.id}" class="qty-input">
                            <button class="qty-increase" data-id="${item.id}">+</button>
                        </div>
                    </div>
                    <div class="cart-item-price">${formatCurrency(itemTotal)}</div>
                    <button class="cart-remove" data-id="${item.id}">Remove</button>
                </div>
            `;
        });
        html += `</div>
            <div class="cart-summary">
                <h3>Order Summary</h3>
                <p>Total: <strong>${formatCurrency(total)}</strong></p>
                <div style="margin-top:12px; display:flex; gap:12px;">
                    <button id="checkout-btn" class="cta-btn cta-primary" style="display:flex; align-items:center; justify-content:center; gap:8px;">
                        <span>💳</span> Checkout with Paystack
                    </button>
                    <button id="clear-cart-btn" class="cta-btn cta-secondary">Clear Cart</button>
                </div>
            </div>
        `;
        el.innerHTML = html;
        // attach listeners
        document.querySelectorAll('.cart-remove').forEach(b => b.addEventListener('click', e => {
            const id = Number(e.currentTarget.dataset.id);
            removeFromCart(id);
            renderCartPage();
        }));
        document.querySelectorAll('.qty-decrease').forEach(b => b.addEventListener('click', e => {
            const id = Number(e.currentTarget.dataset.id);
            const input = document.querySelector('.qty-input[data-id="'+id+'"]');
            const val = Math.max(1, Number(input.value) - 1);
            input.value = val;
            updateQuantity(id, val);
            renderCartPage();
        }));
        document.querySelectorAll('.qty-increase').forEach(b => b.addEventListener('click', e => {
            const id = Number(e.currentTarget.dataset.id);
            const input = document.querySelector('.qty-input[data-id="'+id+'"]');
            const val = Math.max(1, Number(input.value) + 1);
            input.value = val;
            updateQuantity(id, val);
            renderCartPage();
        }));
        document.querySelectorAll('.qty-input').forEach(inp => inp.addEventListener('change', e => {
            const id = Number(e.currentTarget.dataset.id);
            const val = Math.max(1, Number(e.currentTarget.value)||1);
            updateQuantity(id, val);
            renderCartPage();
        }));
        const clearBtn = document.getElementById('clear-cart-btn');
        if (clearBtn) clearBtn.addEventListener('click', () => { if (confirm('Clear cart?')) { clearCart(); renderCartPage(); } });
        // Initialize Paystack checkout
        initializePaystackCheckout();
        updateCartCount();
    }

    // Expose functions globally
    window.joatCart = {
        getCart,
        saveCart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart
    };
    // convenience global
    window.addToCart = addToCart;

    // Initialize count on DOM ready
    document.addEventListener('DOMContentLoaded', () => {
        updateCartCount();
        renderCartPage();
    });
})();
