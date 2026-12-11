1. Node.js 18 ya naya install karo (nodejs.org).
2. ".env.example" ki copy banao, naam rakho ".env", usme Razorpay aur notification keys daalo.
3. Is folder mein terminal kholo:  node server.js   (ya npm start)
4. Browser mein kholo:  http://localhost:3000   (index.html double-click mat karo)
5. Admin Panel:  http://localhost:3000/#admin  (Email: ekomkaar@gmail.com / Password: Farmfresh)

Database & Files:
- db.js: Atomic database layer (products, orders, images)
- database/products.json: Saare products (Admin se add/edit/remove karne par live website par turant update hota hai)
- database/orders.json: Saare orders & transactions
- database/images.json: Product aur site photos ki mapping
- public/images/: High-resolution product & banner photos
- public/uploads/: Admin panel se upload ki gayi high-res images

Razorpay Keys: Razorpay Dashboard (Test Mode) > Account & Settings > API Keys.
Webhook: Account & Settings > Webhooks > URL https://AAPKA-DOMAIN/api/webhook
Secret: wahi jo .env mein RAZORPAY_WEBHOOK_SECRET hai. Events: payment.captured, order.paid

Order Email (ekomkaar@gmail.com par):
- Google Account > Security > 2-Step Verification ON karein > App Passwords banayein
- 16-digit password ko .env mein SMTP_PASS=xxxx... mein daalein.

Auto WhatsApp Alert (Optional):
- Apne WhatsApp se +34 644 71 81 99 par "I allow callmebot to send me messages" bhejein
- Jo API key mile use .env mein WHATSAPP_API_KEY= mein daalein aur ADMIN_WHATSAPP=91... set karein.
