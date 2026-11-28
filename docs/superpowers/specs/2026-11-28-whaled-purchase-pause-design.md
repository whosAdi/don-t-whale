# Whaled purchase pause coach

Whaled helps a member pause before buying an active wishlist item. From the item card, the member answers three short questions about why they want it, when they expect to use it, and what they would give up. Whaled summarizes the tradeoff against the item's target price, the current monthly budget, and recent spending, then suggests one small next step. It never buys, edits, or scores the item.

The current Firebase app uses Firestore client reads for finance. In local development, the browser verifies that the item belongs to the signed-in member, loads their budget and expenses under Firestore rules, and sends a compact summary with the three answers through Vite's local proxy to Ollama. Llama 3.2 runs on the developer's computer. No model key or Firebase Function is needed for Whaled. Suspended and banned accounts cannot access the wishlist. Answers and output are bounded.

The coach is optional. The existing wishlist and purchase flow continue to work when AI is unavailable. A server error leaves the member's answers in place so they can retry. No advice or answers are stored. Whaled describes observed amounts accurately, avoids certainty or pressure to buy, and says when a budget or target price is missing.

Approaches considered: a paid cloud model and a Firebase Function were initially implemented, but the user chose local Llama to avoid API charges. A deterministic rule-based coach would not fulfill the requested AI feature. A local Vite proxy is the chosen implementation for development; a public hosted version would require a separate model host or a model running on each visitor's device.
