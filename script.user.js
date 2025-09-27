// ==UserScript==
// @name         Microworkers Auto Bot (Same Tab + Silent Accept + Timed Hit)
// @namespace    http://tampermonkey.net/
// @version      1.5
// @description  Accept campaign silently, open task in same tab, timed hits, and fail-safe rotation
// @match        https://ttv.microworkers.com/dotask/info/*
// @grant        GM_xmlhttpRequest
// @grant        GM_addStyle
// @connect      ttv.microworkers.com
// ==/UserScript==

(function () {
    'use strict';

    // এখন 2.5s, 6.2s আর 32.5s-এ ট্রিগার হবে
    const secondsToHit = [2.5, 6.2, 32.5]; 
    let isPaused = false;
    let hasAccepted = false;
    let lastHitMark = -1; // ✅ একবারই হিট করানোর জন্য

    // ⏯️ Create Pause/Resume Button
    const button = document.createElement('button');
    button.textContent = '⏸️ Pause';
    button.style.position = 'fixed';
    button.style.bottom = '10px';
    button.style.right = '10px';
    button.style.padding = '6px 12px';
    button.style.background = '#4caf50';
    button.style.color = 'white';
    button.style.border = 'none';
    button.style.zIndex = 9999;
    button.style.cursor = 'pointer';
    button.onclick = () => {
        isPaused = !isPaused;
        button.textContent = isPaused ? '▶️ Resume' : '⏸️ Pause';
        button.style.background = isPaused ? '#f44336' : '#4caf50';
    };
    document.body.appendChild(button);

    // ⛓️ Extract Campaign ID from URL
    function getCampaignId() {
        const match = window.location.href.match(/\/dotask\/info\/([^\/]+)/);
        return match ? match[1] : null;
    }

    // 🚀 Try to accept the campaign silently
    function tryAccept() {
        if (isPaused || hasAccepted) return;

        const campaignId = getCampaignId();
        if (!campaignId) return;

        const formData = new URLSearchParams();
        formData.append('CampaignId', campaignId);

        GM_xmlhttpRequest({
            method: 'POST',
            url: 'https://ttv.microworkers.com/dotask/allocateposition',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
            },
            data: formData.toString(),
            onload: function (response) {
                if (response.status === 200 && response.responseText.includes('/dotask/start/')) {
                    const match = response.responseText.match(/\/dotask\/start\/[a-zA-Z0-9_]+/);
                    if (match) {
                        hasAccepted = true;
                        const startUrl = `https://ttv.microworkers.com${match[0]}`;
                        console.log('✅ Task accepted. Redirecting to start:', startUrl);
                        window.location.href = startUrl; // 🔄 Same tab redirect
                    } else {
                        console.log('⚠️ Accepted, but no task URL found.');
                    }
                } else {
                    console.log('❌ Accept failed. Moving to next...');
                    loadNextCampaign();
                }
            },
            onerror: function () {
                console.log('❌ Network error. Trying next campaign...');
                loadNextCampaign();
            }
        });
    }

    // ⏩ Load the next campaign without reloading the page
    function loadNextCampaign() {
        const links = Array.from(document.querySelectorAll('a'))
            .map(a => a.href)
            .filter(href => href.includes('/dotask/info/') && !href.includes(getCampaignId()));

        if (links.length > 0) {
            const nextUrl = links[Math.floor(Math.random() * links.length)];
            console.log('➡️ Redirecting to next campaign:', nextUrl);
            window.location.href = nextUrl;
        } else {
            console.log('🚫 No more campaigns found on this page.');
        }
    }

    // ⏲️ Start the timed accept logic (100ms check for fractional seconds)
    setInterval(() => {
        const now = new Date();
        const sec = now.getSeconds() + now.getMilliseconds() / 1000;

        const hit = secondsToHit.find(hit => Math.abs(sec - hit) < 0.1);
        if (hit !== undefined) {
            const mark = `${now.getMinutes()}-${Math.floor(hit)}`;
            if (lastHitMark !== mark) {   // ✅ একই সেকেন্ডে ডাবল হিট আটকাবে
                lastHitMark = mark;
                console.log(`🕒 ${sec.toFixed(1)}s hit → Trying accept...`);
                tryAccept();
            }
        }
    }, 100);
})();
