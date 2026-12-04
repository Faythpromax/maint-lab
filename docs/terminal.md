## Cách kết nối các công cụ trong cmd/powershell
# 9router
$env:GATEWAY_KEY = "<9router key>"
9router
$h = @{ Authorization = "Bearer $env:GATEWAY_KEY" }
$body = @{
  model = "gemini/gemini-3.5-flash-lite"
  messages = @(@{ role = "user"; content = "Trả lời cho tôi đúng hai chữ với ý nghĩa là: Tôi đang cảm thấy rất mệt" })
  max_tokens = 200
} | ConvertTo-Json -Depth 5

$r = Invoke-WebRequest -Method Post -Uri "http://localhost:20128/v1/chat/completions" `
  -Headers $h -ContentType "application/json; charset=utf-8" -Body $body
$r.Content
gemini/gemini-3.5-flash-lite