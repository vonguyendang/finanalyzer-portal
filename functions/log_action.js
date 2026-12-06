export async function onRequest(context) {
    const { request, env } = context;
    
    const corsHeaders = {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Content-Type': 'application/json; charset=utf-8'
    };

    // Chỉ cho phép GET, POST, OPTIONS
    if (!['GET', 'POST', 'OPTIONS'].includes(request.method)) {
        return new Response(JSON.stringify({ status: "error", message: "Method not allowed" }), { status: 405, headers: corsHeaders });
    }

    // Giới hạn kích thước payload POST
    if (request.method === 'POST') {
        const contentLength = parseInt(request.headers.get('Content-Length') || '0', 10);
        if (contentLength > 1024) {
            return new Response(JSON.stringify({ status: "error", message: "Payload too large" }), { status: 413, headers: corsHeaders });
        }
    }

    // Xử lý preflight request
    if (request.method === 'OPTIONS') {
        return new Response(null, { headers: corsHeaders });
    }

    // --- BỘ LỌC CHỐNG SPAM (ANTI-DDOS API) ---
    // Ngăn chặn việc ai đó dùng Tool (Postman, cURL) bắn request rác làm đầy dung lượng KV
    const requestUrl = new URL(request.url);
    const host = requestUrl.hostname; // Lấy tên miền hiện tại đang chạy web
    
    // Nếu là môi trường chạy dưới máy (localhost) thì cho qua luôn
    const isLocal = host === 'localhost' || host === '127.0.0.1';

    if (!isLocal) {
        const referer = request.headers.get('Referer') || '';
        const origin = request.headers.get('Origin') || '';
        
        let isAllowed = false;
        // Kiểm tra xem request có thực sự được gọi từ chính giao diện của web hay không
        if (referer && referer.includes(host)) isAllowed = true;
        if (origin && origin.includes(host)) isAllowed = true;

        // Nếu không hợp lệ (Bị gọi từ tên miền khác, hoặc gọi trực tiếp bằng tool) -> CHẶN
        if (!isAllowed) {
            return new Response(JSON.stringify({ 
                status: "error", 
                message: "Truy cập bị từ chối. Request không hợp lệ." 
            }), { status: 403, headers: corsHeaders });
        }
    }
    // ------------------------------------------

    try {
        let appId = 'unknown';
        
        // Nhận dữ liệu từ GET hoặc POST
        if (request.method === 'POST') {
            const data = await request.json();
            if (data && data.app_id) {
                appId = data.app_id;
            }
        } else if (request.method === 'GET') {
            const url = new URL(request.url);
            const paramAppId = url.searchParams.get('app_id');
            if (paramAppId) {
                appId = paramAppId;
            }
        }

        const ALLOWED_APPS = new Set([
            'bctc', 'kthkd', 'tracuu-hkd', 'tncn', 'vat', 'bhxh1lan',
            'gross-net', 'bhtn', 'thaisan', 'laivay', 'khanangvay', 'tietkiem'
        ]);

        // Cập nhật biến đếm nhanh (chỉ ghi nhận app_id hợp lệ)
        if (ALLOWED_APPS.has(appId)) {
            // Đọc dữ liệu cũ
            let realStats = await env.FINANALYZER_KV.get('real_stats', { type: 'json' });
            if (!realStats || typeof realStats !== 'object') {
                realStats = {};
            }
            
            // Tăng biến đếm
            if (!realStats[appId]) {
                realStats[appId] = 0;
            }
            realStats[appId]++;
            
            // Lưu lại vào KV
            await env.FINANALYZER_KV.put('real_stats', JSON.stringify(realStats));
        }

        return new Response(JSON.stringify({
            status: "success",
            message: "Tracking data saved"
        }), { headers: corsHeaders });
        
    } catch (err) {
        return new Response(JSON.stringify({
            status: "error",
            message: err.message || "Invalid payload"
        }), { status: 400, headers: corsHeaders });
    }
}
