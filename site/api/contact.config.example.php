<?php
/**
 * Copy this file to ONE of these locations (NEVER commit real secrets to Git):
 *   1. Recommended (outside public_html, survives Git deploys):
 *      /home/<your-hostinger-user>/contact.config.php
 *   2. Inside the repo (gitignored):
 *      site/api/contact.config.php
 *
 * Get a bot token from @BotFather on Telegram.
 * Tip: rotate any previously exposed token using /revoke in @BotFather.
 */
return [
    'bot_token' => 'PASTE_YOUR_TELEGRAM_BOT_TOKEN_HERE',
    'chat_id'   => 'PASTE_YOUR_TELEGRAM_CHAT_ID_HERE',
];
