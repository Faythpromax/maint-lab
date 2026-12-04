import http from "node:http";

let rateHits = 0;
const state = { quotaLeft: 3, session: [], usage: [], billedTokens: 0 };
const view = () => ({
  quotaLeft: state.quotaLeft,
  sessionMessages: state.session.length,
  usageEntries: state.usage.length,
  billedTokens: state.billedTokens,
});
const send = (res, code, body, headers = {}) => {
  res.writeHead(code, { "Content-Type": "application/json", ...headers });
  res.end(JSON.stringify(body));
};

http.createServer((req, res) => {
  const url = req.url.split("?")[0];

  if (url === "/reset-mock") {                       // đặt lại mọi thứ để thử lại từ đầu
    rateHits = 0;
    Object.assign(state, { quotaLeft: 3, session: [], usage: [], billedTokens: 0 });
    return send(res, 200, view());
  }
  if (url === "/rate-limit") {                       // 2 lần 429 có Retry-After, lần 3 thành công
    rateHits++;
    if (rateHits <= 2) return send(res, 429, { error: { code: "rate_limited" } }, { "Retry-After": "2" });
    return send(res, 200, { ok: true, attempt: rateHits });
  }
  if (url === "/unauthorized") return send(res, 401, { error: { code: "bad_key" } });
  if (url === "/forbidden") return send(res, 403, { error: { code: "forbidden" } });
  if (url === "/timeout") return;                    // không bao giờ trả lời

  if (url === "/chat") {                             // mỗi lượt tốn 1 quota, 10 token
    if (state.quotaLeft <= 0) return send(res, 429, { error: { code: "quota_exhausted" } });
    state.quotaLeft--;
    state.session.push("tin nhắn");
    state.usage.push(10);
    state.billedTokens += 10;
    return send(res, 200, { ok: true, tokens: 10 });
  }
  if (url === "/reset-session") { state.session = []; return send(res, 200, view()); }
  if (url === "/clear-usage") { state.usage = []; return send(res, 200, view()); }
  if (url === "/state") return send(res, 200, view());

  send(res, 404, { error: { code: "not_found" } });
}).listen(9999, "127.0.0.1");
console.log("mock chạy ở 127.0.0.1:9999");

// Chạy cho terminal PowerShell
// function Call-WithRetry($url, $max = 3) {
//   for ($i = 1; $i -le $max; $i++) {
//     try { $r = Invoke-WebRequest -Method Post $url -SkipHttpErrorCheck -TimeoutSec 5 }
//     catch { Write-Host "Lần ${i}: lỗi mạng hoặc timeout"; Start-Sleep 2; continue }
//     $code = [int]$r.StatusCode
//     if ($code -eq 429) {
//       $err = ($r.Content | ConvertFrom-Json).error.code
//       if ($err -eq "quota_exhausted") { Write-Host "Hết quota, KHÔNG thử lại"; return $r }
//       $ra = $r.Headers['Retry-After'] | Select-Object -First 1
//       Write-Host "Lần ${i}: 429, chờ ${ra} giây"; Start-Sleep ([int]$ra); continue
//     }
//     if ($code -eq 401 -or $code -eq 403) { Write-Host "${code}: sai key hoặc không có quyền, KHÔNG thử lại"; return $r }
//     return $r
//   }
//   Write-Host "Hết số lần thử"
// }