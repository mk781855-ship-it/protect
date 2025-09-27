// ==UserScript==
// @name         Secure Loader (Render server থেকে স্ক্রিপ্ট আনে)
// @match        https://ttv.microworkers.com/dotask/info/*
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// ==/UserScript==

(async function() {
    // Token-in-storage approach. Before running, put your token into Tampermonkey storage:
    // 1) Open browser console on any page
    // 2) Run: GM_setValue('pss_token', 'YOUR_JWT_TOKEN_HERE')
    // You can also implement a small UI to set it.
    const token = await GM_getValue('pss_token');
    if (!token) {
        console.error('No token found in Tampermonkey storage. Set it with GM_setValue("pss_token", "<token>")');
        return;
    }

    GM_xmlhttpRequest({
        method: "GET",
        url: "https://your-render-service.onrender.com/script",
        headers: {
            "Authorization": "Bearer " + token
        },
        onload: function(res) {
            if (res.status === 200) {
                const script = document.createElement("script");
                script.textContent = res.responseText;
                document.documentElement.appendChild(script);
            } else {
                console.error("স্ক্রিপ্ট আনতে ব্যর্থ:", res.status, res.responseText);
            }
        }
    });
})();
