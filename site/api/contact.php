<?php
/**
 * Secure Telegram contact backend for codebyutkarsh.in
 * Endpoint: POST /api/contact
 *
 * Credentials are NEVER stored in client-side JS or committed to Git.
 * Configure via ONE of (checked in order):
 *   1. Environment variables: TELEGRAM_BOT_TOKEN & TELEGRAM_CHAT_ID
 *   2. Private file above public_html: <home>/contact.config.php
 *   3. Gitignored file beside this script: site/api/contact.config.php
 */

declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

function respond(int $code, array $payload) {
    http_response_code($code);
    echo json_encode($payload, JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    header('Allow: POST');
    respond(405, ['ok' => false, 'error' => 'Method not allowed.']);
}

// Parse JSON or form-encoded body
$raw = file_get_contents('php://input');
$data = [];
if ($raw !== false && $raw !== '') {
    $decoded = json_decode($raw, true);
    if (is_array($decoded)) {
        $data = $decoded;
    }
}
if (!$data && !empty($_POST)) {
    $data = $_POST;
}

// Honeypot trap — pretend success so bots move on
$honeypot = trim((string)($data['website'] ?? ''));
if ($honeypot !== '') {
    respond(200, ['ok' => true]);
}

// Extract & sanitize fields
$clean = static function (string $val, int $max): string {
    $val = str_replace(["\r\n", "\r"], "\n", $val);
    $val = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $val) ?? '';
    $val = trim($val);
    return function_exists('mb_substr') ? mb_substr($val, 0, $max, 'UTF-8') : substr($val, 0, $max);
};

$name    = $clean((string)($data['name'] ?? ''), 120);
$email   = $clean((string)($data['from'] ?? $data['email'] ?? ''), 254);
$subject = $clean((string)($data['subject'] ?? ''), 150);
$message = $clean((string)($data['message'] ?? ''), 5000);

if ($email === '' || !filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(400, ['ok' => false, 'error' => 'Please enter a valid email address.']);
}
if ((function_exists('mb_strlen') ? mb_strlen($message, 'UTF-8') : strlen($message)) < 2) {
    respond(400, ['ok' => false, 'error' => 'Please write a short message before sending.']);
}

// Same-origin soft check (allows missing Origin for direct server tests)
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
if ($origin !== '') {
    $host = strtolower((string)($_SERVER['HTTP_HOST'] ?? ''));
    $originHost = strtolower((string)(parse_url($origin, PHP_URL_HOST) ?? ''));
    $serverHost = strtolower((string)(explode(':', $host)[0] ?? ''));
    if ($originHost !== '' && $serverHost !== '' && $originHost !== $serverHost) {
        respond(403, ['ok' => false, 'error' => 'Cross-origin requests are not allowed.']);
    }
}

// Lightweight IP rate limit (5 requests per 10 minutes)
$ip = (string)($_SERVER['HTTP_CF_CONNECTING_IP'] ?? $_SERVER['REMOTE_ADDR'] ?? 'unknown');
$rateFile = rtrim(sys_get_temp_dir(), '/\\') . '/cbu_contact_' . hash('sha256', $ip) . '.json';
$now = time();
$window = 600;
$limit = 5;
$hits = [];
if (is_file($rateFile)) {
    $prev = json_decode((string)@file_get_contents($rateFile), true);
    if (is_array($prev)) {
        $hits = array_values(array_filter($prev, static fn($t) => is_int($t) && ($now - $t) < $window));
    }
}
if (count($hits) >= $limit) {
    respond(429, ['ok' => false, 'error' => 'Too many messages sent recently. Please wait a few minutes and try again.']);
}

// Load Telegram credentials safely
$botToken = trim((string)(getenv('TELEGRAM_BOT_TOKEN') ?: ''));
$chatId   = trim((string)(getenv('TELEGRAM_CHAT_ID') ?: ''));

if ($botToken === '' || $chatId === '') {
    $candidates = [
        dirname(__DIR__, 3) . '/contact.config.php', // outside public_html (recommended)
        __DIR__ . '/contact.config.php',              // gitignored local override
    ];
    foreach ($candidates as $file) {
        if (is_file($file)) {
            $cfg = require $file;
            if (is_array($cfg)) {
                $botToken = $botToken !== '' ? $botToken : trim((string)($cfg['bot_token'] ?? ''));
                $chatId   = $chatId !== '' ? $chatId : trim((string)($cfg['chat_id'] ?? ''));
            }
            if ($botToken !== '' && $chatId !== '') break;
        }
    }
}

if ($botToken === '' || $chatId === '') {
    respond(503, [
        'ok' => false,
        'configured' => false,
        'error' => 'Telegram backend is not configured yet on the server.',
    ]);
}

// Format plain-text Telegram notification (no parse_mode injection risks)
$lines = ['📬 New Portfolio Message (codebyutkarsh.in)', ''];
if ($name !== '') {
    $lines[] = "👤 Name: {$name}";
}
$lines[] = "📧 Email: {$email}";
$lines[] = '📝 Subject: ' . ($subject !== '' ? $subject : '(No subject)');
$lines[] = '';
$lines[] = '💬 Message:';
$lines[] = $message;
$text = implode("\n", $lines);

// Telegram Bot API limit is 4096 chars per message
if ((function_exists('mb_strlen') ? mb_strlen($text, 'UTF-8') : strlen($text)) > 4090) {
    $text = (function_exists('mb_substr') ? mb_substr($text, 0, 4085, 'UTF-8') : substr($text, 0, 4085)) . "\n...";
}

$tgUrl = "https://api.telegram.org/bot{$botToken}/sendMessage";
$body  = json_encode([
    'chat_id' => $chatId,
    'text' => $text,
    'disable_web_page_preview' => true,
], JSON_UNESCAPED_UNICODE);

$responseBody = false;
$httpCode = 0;

if (function_exists('curl_init')) {
    $ch = curl_init($tgUrl);
    curl_setopt_array($ch, [
        CURLOPT_POST => true,
        CURLOPT_POSTFIELDS => $body,
        CURLOPT_HTTPHEADER => ['Content-Type: application/json'],
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_CONNECTTIMEOUT => 5,
        CURLOPT_TIMEOUT => 8,
    ]);
    $responseBody = curl_exec($ch);
    $httpCode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
} else {
    $ctx = stream_context_create([
        'http' => [
            'method' => 'POST',
            'header' => "Content-Type: application/json\r\n",
            'content' => $body,
            'timeout' => 8,
            'ignore_errors' => true,
        ],
    ]);
    $responseBody = @file_get_contents($tgUrl, false, $ctx);
    if (isset($http_response_header[0]) && preg_match('/\s(\d{3})\s/', $http_response_header[0], $m)) {
        $httpCode = (int)$m[1];
    }
}

$tgJson = is_string($responseBody) ? json_decode($responseBody, true) : null;
if ($httpCode < 200 || $httpCode >= 300 || !is_array($tgJson) || empty($tgJson['ok'])) {
    respond(502, [
        'ok' => false,
        'error' => 'Could not deliver your message right now. Please use your email app instead.',
    ]);
}

// Record successful hit for rate limiting
$hits[] = $now;
@file_put_contents($rateFile, json_encode($hits), LOCK_EX);

respond(200, ['ok' => true]);
