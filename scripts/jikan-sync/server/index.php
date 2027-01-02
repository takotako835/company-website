<?php
/*
 * LP「社長の時間を、取り戻す。」の受け取り役(レンタルサーバーの /jikan/ に置く)。
 *
 * やること:
 *   1. いつもどおり、このフォルダの index.html を返す(見る方を、待たせない)。
 *   2. そのあとで、HPのサーバーにある一覧を見て、変わったファイルだけを受け取り、このフォルダに置く(5分に1回まで)。
 *
 * 安全のための決まり:
 *   - 受け取る先は、下の SRC だけ(外から、変えられない)。
 *   - 置けるのは、決まった種類のファイルだけ(html・書体・画像・動画)。PHP などは、置けない。
 *   - 受け取ったものは、一覧にある大きさと目印(SHA-256)が合うときだけ、置く。
 *   - このフォルダのファイルは、消さない。
 *   - 受け取りに失敗しても、ページはこれまでの中身のまま開く。
 *
 * ようすを見る: /jikan/?sync=status   すぐに確かめに行かせる: /jikan/?sync=1 (30秒に1回まで)
 * 止めるとき: この index.php を消す(.htaccess の DirectoryIndex で、index.html がそのまま開く)。
 */
define('SRC', 'https://www.ywc-maido-okini.com/jikan-src/');
define('CANONICAL', 'rel="canonical" href="https://ywc-maido-okini.com/jikan/"');
define('EVERY', 300);          // 確かめに行く間隔(秒)
define('EVERY_FORCED', 30);    // ?sync=1 のときの間隔(秒)
define('MAX_FILES', 40);
define('MAX_BYTES', 30 * 1024 * 1024);
define('NAME', '#^[a-z0-9][a-z0-9_\-]*(?:/[a-z0-9][a-z0-9_\-]*)*\.(?:html|woff2|png|jpg|webp|svg|mp4)$#');

$dir = __DIR__;
$work = $dir . '/.sync';
$mode = isset($_GET['sync']) ? (string) $_GET['sync'] : '';

/* ようすを見る(秘密は、何も出さない) */
if ($mode === 'status') {
    header('Content-Type: text/plain; charset=UTF-8');
    header('Cache-Control: no-store');
    header('X-Robots-Tag: noindex');
    $state = @file_get_contents($work . '/state.txt');
    echo $state !== false ? $state : "まだ、確かめに行っていません。\n";
    exit;
}

/* 1. ページを返す */
$page = $dir . '/index.html';
if (!is_file($page)) {
    http_response_code(503);
    header('Content-Type: text/plain; charset=UTF-8');
    echo "ただいま、準備中です。";
} else {
    $mtime = filemtime($page);
    $etag = '"' . dechex($mtime) . '-' . dechex(filesize($page)) . '"';
    header('Content-Type: text/html; charset=UTF-8');
    header('Cache-Control: no-cache');
    header('Last-Modified: ' . gmdate('D, d M Y H:i:s', $mtime) . ' GMT');
    header('ETag: ' . $etag);
    $inm = isset($_SERVER['HTTP_IF_NONE_MATCH']) ? trim($_SERVER['HTTP_IF_NONE_MATCH']) : '';
    if ($inm === $etag) {
        http_response_code(304);
    } elseif (!isset($_SERVER['REQUEST_METHOD']) || $_SERVER['REQUEST_METHOD'] !== 'HEAD') {
        header('Content-Length: ' . filesize($page));
        readfile($page);
    }
}
/* 見る方への返事は、ここで終える。あとの受け取りは、裏で行う */
if (function_exists('fastcgi_finish_request')) {
    fastcgi_finish_request();
} else {
    @ob_end_flush();
    @flush();
}
ignore_user_abort(true);
@set_time_limit(120);

/* 2. 受け取り */
jikan_sync($dir, $work, $mode === '1');

function jikan_fetch($url, $timeout)
{
    if (function_exists('curl_init')) {
        $ch = curl_init($url);
        curl_setopt_array($ch, array(
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_FOLLOWLOCATION => false,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_SSL_VERIFYPEER => true,
            CURLOPT_SSL_VERIFYHOST => 2,
            CURLOPT_USERAGENT => 'jikan-sync/1',
        ));
        $body = curl_exec($ch);
        $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        return ($body !== false && $code === 200) ? $body : false;
    }
    $ctx = stream_context_create(array('http' => array('timeout' => $timeout, 'follow_location' => 0, 'user_agent' => 'jikan-sync/1')));
    $body = @file_get_contents($url, false, $ctx);
    $ok = isset($http_response_header[0]) && strpos($http_response_header[0], ' 200') !== false;
    return ($body !== false && $ok) ? $body : false;
}

function jikan_note($work, $text)
{
    @file_put_contents($work . '/state.txt', gmdate('Y-m-d H:i:s') . " UTC\n" . $text . "\n");
}

function jikan_sync($dir, $work, $forced)
{
    if (!is_dir($work) && !@mkdir($work, 0755)) {
        return;
    }
    // 作業用のフォルダは、外から開けないようにする
    if (!is_file($work . '/.htaccess')) {
        @file_put_contents($work . '/.htaccess', "Require all denied\n");
    }
    // 同時に2つは、動かさない
    $lock = @fopen($work . '/lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX | LOCK_NB)) {
        return;
    }
    $mark = $work . '/checked';
    $last = is_file($mark) ? filemtime($mark) : 0;
    if (time() - $last < ($forced ? EVERY_FORCED : EVERY)) {
        flock($lock, LOCK_UN);
        return;
    }
    @touch($mark);

    $raw = jikan_fetch(SRC . 'manifest.json?t=' . time(), 15);
    $man = $raw !== false ? json_decode($raw, true) : null;
    if (!is_array($man) || !isset($man['files']) || !is_array($man['files']) || count($man['files']) < 1 || count($man['files']) > MAX_FILES) {
        jikan_note($work, '一覧を受け取れませんでした。ページは、これまでの中身のままです。');
        flock($lock, LOCK_UN);
        return;
    }
    // 一覧を確かめる。index.html は、いちばん最後に置く(書体や画像が、先にそろうように)
    $todo = array();
    $index = null;
    foreach ($man['files'] as $f) {
        $p = isset($f['p']) && is_string($f['p']) ? $f['p'] : '';
        $s = isset($f['s']) && is_int($f['s']) ? $f['s'] : -1;
        $h = isset($f['h']) && is_string($f['h']) ? strtolower($f['h']) : '';
        if (!preg_match(NAME, $p) || strlen($p) > 120 || $s < 1 || $s > MAX_BYTES || !preg_match('/^[0-9a-f]{64}$/', $h)) {
            jikan_note($work, '一覧に、受け取れない名前か値がありました。何も変えていません。');
            flock($lock, LOCK_UN);
            return;
        }
        $local = $dir . '/' . $p;
        if (is_file($local) && filesize($local) === $s && hash_file('sha256', $local) === $h) {
            continue;
        }
        if ($p === 'index.html') {
            $index = array($p, $s, $h);
        } else {
            $todo[] = array($p, $s, $h);
        }
    }
    if ($index !== null) {
        $todo[] = $index;
    }
    $done = array();
    foreach ($todo as $item) {
        list($p, $s, $h) = $item;
        $body = jikan_fetch(SRC . $p . '?h=' . substr($h, 0, 12), 90);
        if ($body === false || strlen($body) !== $s || hash('sha256', $body) !== $h) {
            jikan_note($work, $p . " を受け取れませんでした(大きさか目印が、一覧と合いません)。\n置けたもの: " . ($done ? implode(', ', $done) : 'なし'));
            flock($lock, LOCK_UN);
            return;
        }
        if ($p === 'index.html' && strpos($body, CANONICAL) === false) {
            jikan_note($work, '受け取った index.html が、このLPのものではありませんでした。置いていません。');
            flock($lock, LOCK_UN);
            return;
        }
        $local = $dir . '/' . $p;
        $parent = dirname($local);
        if (!is_dir($parent) && !@mkdir($parent, 0755, true)) {
            jikan_note($work, $p . ' を置くフォルダを、作れませんでした。');
            flock($lock, LOCK_UN);
            return;
        }
        $tmp = $work . '/tmp-' . md5($p . $h);
        if (@file_put_contents($tmp, $body) !== $s || !@rename($tmp, $local)) {
            @unlink($tmp);
            jikan_note($work, $p . ' を置けませんでした(フォルダに、書き込めません)。');
            flock($lock, LOCK_UN);
            return;
        }
        @chmod($local, 0644);
        $done[] = $p;
    }
    $top = '';
    foreach ($man['files'] as $f) {
        if ($f['p'] === 'index.html') {
            $top = substr($f['h'], 0, 12);
        }
    }
    jikan_note($work, "最新です。index.html の目印: " . $top . "\n今回置いたもの: " . ($done ? implode(', ', $done) : 'なし(変わっていません)'));
    flock($lock, LOCK_UN);
}
