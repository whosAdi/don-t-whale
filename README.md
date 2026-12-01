# Don't Whale

Don't Whale helps players track game spending, plan purchases, and talk with other members.

## About the system

Don't Whale is a spending companion for gamers. It brings budgets, expenses, purchases, and wishlists into one place so members can see what they can afford before buying games or in-game items. Members can also share experiences through community posts, follow each other, and have private conversations. The goal is to make game spending more intentional while keeping the hobby enjoyable.

## Access the app

Open **[dont-whale.vercel.app](https://dont-whale.vercel.app)** in your browser. Select **Get started** to create an account with email and password or Google, or select **Log in** if you already have an account. New members complete their profile before entering the app.

If you forget your password, select **Forgot password?** on the login page to receive a reset link by email.

## What you can do

- Track your budget, expenses, purchases, and wishlist.
- Ask Whaled for a short reflection before making a wishlist purchase.
- Join community discussions, follow other members, and exchange private messages.
- Update your profile and account settings.

## Whaled purchase pause coach

Whaled is an AI coach available through **Ask Whaled** on a wishlist item. It asks three short questions about why you want the item now, when you expect to use it, and what you would delay or give up to buy it. It then considers your answers alongside the item's target price, your monthly budget, and recent spending. Whaled responds with a reflection, the tradeoff, and a practical next step to help you decide whether to buy now or wait. It does not make purchases or record them for you.

## Hosting and services

The live web app is hosted on [Vercel](https://dont-whale.vercel.app). Firebase Authentication manages accounts, and Cloud Firestore stores app data. Google sign-in is enabled for the Vercel domain.

Whaled and the monthly spending recap use a Vercel server function to call the Gemini Developer API. The Gemini key stays on the server.

Admin account deletion and catalog image uploads depend on a separate Firebase Cloud Function. These actions cannot complete on the live site until that function is deployed. Post deletion works through Firestore and does not require the function.

The Firestore access rules are in [`firestore.rules`](firestore.rules). The legacy Express/MySQL API in `server/` is retained as migration reference and is not used by the live Vercel app.
