<?php
/**
 * Secret Santa de Jules (/secret-santa/): shared times and "secret revealed" ticks for 5 players.
 * OVH fallback of worker/secret-santa.ts (the Worker serves the site since 30 Nov 2026); same URL, same answers.
 *
 * The server never receives a code, a recipient or a hash of either. It stores only: first name,
 * event type, UTC time, and the time in ms for scores, in data/secret-santa.json (locked while updated).
 * No IP is kept: rate limiting uses a salted hash in a file for the current minute, deleted the next minute.
 * Everything is deleted on 31 Dec 2026 at the latest, and writes are refused after that.
 * Admin (Antoine only, page /secret-santa/admin/): POST {"action":"check"} or {"action":"reset"[,"name":"Jules"]}
 * with Authorization: Bearer <token from .htsecretsanta_token>.
 */

declare(strict_types=1);

const PLAYERS         = ['Antoine', 'Jules', 'Élise', 'Marie', 'Pierre'];
const EVENTS          = ['code_ok', 'revealed'];
const MS_MIN          = 5000;
const MS_MAX          = 3600000;
const MAX_BODY        = 1024;      // bytes
const PER_MINUTE      = 60;        // requests per IP (julesdumont.lol arrives through Vercel's proxy)
const SANTA_END       = 1798754400; // 2026-12-31T22:00:00Z (23:00 Paris)
const ALLOWED_ORIGINS = ['https://antoinedumont.fr', 'https://www.antoinedumont.fr', 'http://localhost:5173', 'http://localhost:4173', 'http://127.0.0.1:8099', 'https://julesdumont.lol', 'https://www.julesdumont.lol'];

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex');

function out(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}
// Never show a PHP error, a path or a stack trace.
ini_set('display_errors', '0');
set_exception_handler(static function (): void { out(503, ['ok' => false, 'error' => 'off']); });

function origin_ok(): bool
{
    $origin = $_SERVER['HTTP_ORIGIN'] ?? '';
    if ($origin !== '') return in_array($origin, ALLOWED_ORIGINS, true);
    $ref = $_SERVER['HTTP_REFERER'] ?? '';
    foreach (ALLOWED_ORIGINS as $o) if (strpos($ref, $o . '/') === 0) return true;
    return false;
}

$now = time();
$dataDir = __DIR__ . '/data';
if (!is_dir($dataDir)) @mkdir($dataDir, 0750, true);
$file = "$dataDir/secret-santa.json";
if ($now >= SANTA_END && is_file($file)) @unlink($file);

// ---- 30 requests per minute per IP (hashed, file of the current minute only) ----
$minute = intdiv($now, 60);
$rateFile = "$dataDir/secret-santa-rate-$minute.json";
foreach (glob("$dataDir/secret-santa-rate-*.json") ?: [] as $f) if ($f !== $rateFile) @unlink($f);
$who = substr(hash('sha256', 'santa|' . ($_SERVER['REMOTE_ADDR'] ?? '0') . '|' . $minute), 0, 16);
$rh = @fopen($rateFile, 'c+');
if ($rh) {
    flock($rh, LOCK_EX);
    $hits = json_decode((string) stream_get_contents($rh), true);
    if (!is_array($hits)) $hits = [];
    $hits[$who] = (int) ($hits[$who] ?? 0) + 1;
    ftruncate($rh, 0);
    rewind($rh);
    fwrite($rh, json_encode($hits));
    flock($rh, LOCK_UN);
    fclose($rh);
    if ($hits[$who] > PER_MINUTE) out(429, ['ok' => false, 'error' => 'rate']);
}

/** Opens the data file locked; returns [handle, rows] with rows keyed "<name>|<type>". */
function open_rows(string $file, int $lock): array
{
    $fh = @fopen($file, 'c+');
    if (!$fh) out(503, ['ok' => false, 'error' => 'off']);
    flock($fh, $lock);
    $rows = json_decode((string) stream_get_contents($fh), true);
    return [$fh, is_array($rows) ? $rows : []];
}

function iso(int $t): string { return gmdate('Y-m-d\TH:i:s\Z', $t); }

$method = $_SERVER['REQUEST_METHOD'] ?? '';
if ($method === 'GET') {
    if (($_SERVER['HTTP_ORIGIN'] ?? '') !== '' && !origin_ok()) out(403, ['ok' => false, 'error' => 'origin']);
    [$fh, $rows] = open_rows($file, LOCK_SH);
    flock($fh, LOCK_UN);
    fclose($fh);
    $players = [];
    $updated = null;
    foreach (PLAYERS as $name) {
        $get = static fn(string $t) => is_array($rows["$name|$t"] ?? null) ? $rows["$name|$t"] : null;
        foreach (['code_ok', 'revealed', 'score'] as $t) {
            $at = $get($t)['at'] ?? null;
            if (is_string($at) && ($updated === null || $at > $updated)) $updated = $at;
        }
        $players[] = [
            'name' => $name,
            'code_ok_at' => $get('code_ok')['at'] ?? null,
            'revealed_at' => $get('revealed')['at'] ?? null,
            'ms' => $get('score')['ms'] ?? null,
        ];
    }
    $seals = [];
    foreach (PLAYERS as $name) if (is_array($rows["seal|$name"] ?? null)) $seals[$name] = $rows["seal|$name"];
    out(200, ['players' => $players, 'updated_at' => $updated, 'seals' => (object) $seals]);
}
if ($method !== 'POST') out(405, ['ok' => false, 'error' => 'method']);

$ctype = strtolower(trim(explode(';', $_SERVER['CONTENT_TYPE'] ?? '')[0]));
if ($ctype !== 'application/json') out(415, ['ok' => false, 'error' => 'type']);
$raw = (string) file_get_contents('php://input', false, null, 0, MAX_BODY + 1);
if (strlen($raw) > MAX_BODY) out(400, ['ok' => false, 'error' => 'bad']);
$in = json_decode($raw, true);
if (!is_array($in) || array_is_list($in) && $in !== []) out(400, ['ok' => false, 'error' => 'bad']);

// Antoine's admin actions (check = log in on /secret-santa/admin/, reset = all or one player):
// token first, so curl works without an Origin header.
if (in_array($in['action'] ?? null, ['reset', 'check', 'seal'], true)) {
    $tokenFile = __DIR__ . '/.htsecretsanta_token';
    $token = is_readable($tokenFile) ? trim((string) file_get_contents($tokenFile)) : '';
    $auth = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
    $given = strpos($auth, 'Bearer ') === 0 ? trim(substr($auth, 7)) : '';
    if ($token === '' || $given === '' || !hash_equals(hash('sha256', $token), hash('sha256', $given))) out(401, ['ok' => false, 'error' => 'auth']);
    if ($in['action'] === 'check') out(200, ['ok' => true]);
    $one = $in['name'] ?? null;
    if ($one !== null && (!is_string($one) || !in_array($one, PLAYERS, true))) out(400, ['ok' => false, 'error' => 'bad']);
    if ($in['action'] === 'seal') {
        // Antoine changed this player's code in the admin page: store the sealed recipient (never the code).
        $b64 = static fn($v, int $max) => is_string($v) && $v !== '' && strlen($v) <= $max && preg_match('~^[A-Za-z0-9+/=]+$~', $v);
        $it = $in['it'] ?? null;
        if ($one === null || !$b64($in['s'] ?? null, 48) || !$b64($in['i'] ?? null, 32) || !$b64($in['x'] ?? null, 96) || !is_int($it) || $it < 1 || $it > 1000000) out(400, ['ok' => false, 'error' => 'bad']);
        [$fh, $rows] = open_rows($file, LOCK_EX);
        $rows["seal|$one"] = ['s' => $in['s'], 'i' => $in['i'], 'x' => $in['x'], 'it' => $it];
    } else {
    [$fh, $rows] = open_rows($file, LOCK_EX);
    if ($one === null) $rows = array_filter($rows, static fn($k) => strpos((string) $k, 'seal|') === 0, ARRAY_FILTER_USE_KEY);
    else foreach (['code_ok', 'revealed', 'score'] as $t) unset($rows["$one|$t"]);
    }
    ftruncate($fh, 0);
    rewind($fh);
    if ($rows !== []) fwrite($fh, json_encode($rows, JSON_UNESCAPED_UNICODE));
    flock($fh, LOCK_UN);
    fclose($fh);
    out(200, ['ok' => true]);
}

if (!origin_ok()) out(403, ['ok' => false, 'error' => 'origin']);
if ($now >= SANTA_END) out(410, ['ok' => false, 'error' => 'closed']);
$name = $in['name'] ?? null;
if (!is_string($name) || !in_array($name, PLAYERS, true)) out(400, ['ok' => false, 'error' => 'bad']);

$action = $in['action'] ?? null;
if ($action === 'event') {
    $type = $in['type'] ?? null;
    if (!is_string($type) || !in_array($type, EVENTS, true)) out(400, ['ok' => false, 'error' => 'bad']);
    $row = ['at' => iso($now)];
} elseif ($action === 'score') {
    $ms = $in['ms'] ?? null;
    if (!is_int($ms) || $ms < MS_MIN || $ms > MS_MAX) out(400, ['ok' => false, 'error' => 'bad']);
    $type = 'score';
    $row = ['at' => iso($now), 'ms' => $ms];
} else {
    out(400, ['ok' => false, 'error' => 'bad']);
}

[$fh, $rows] = open_rows($file, LOCK_EX);
$key = "$name|$type";
$fresh = !isset($rows[$key]);
if ($fresh) {
    $rows[$key] = $row;
    ftruncate($fh, 0);
    rewind($fh);
    fwrite($fh, json_encode($rows, JSON_UNESCAPED_UNICODE));
}
flock($fh, LOCK_UN);
fclose($fh);

if ($fresh) out(201, ['ok' => true]);
if ($type === 'score') out(409, ['ok' => false, 'already' => true]);
out(200, ['ok' => true, 'already' => true]);
