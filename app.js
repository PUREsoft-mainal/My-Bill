const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycbxMA7WFMmGrJP_6KxN_ut5c9eal8k-X3EXxLAm4nQC8wnp6EA9J2HJUNTrZIkmSrqgMlw/exec";
let allRecords = [];

let deviceID = localStorage.getItem("factory_device_id");
if (!deviceID) {
    deviceID = "DEV-" + Math.floor(100000 + Math.random() * 900000);
    localStorage.setItem("factory_device_id", deviceID);
}

function switchTab(sectionId, btn) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    document.getElementById(sectionId).classList.add('active');
    btn.classList.add('active');
}

function addRow() {
    const tbody = document.getElementById("items-body");
    const tr = document.createElement("tr");
    tr.innerHTML = `
        <td><input type="text" class="item-name" placeholder="اسم الصنف"></td>
        <td><input type="number" class="item-qty" value="1" min="0" oninput="calcInvoice()"></td>
        <td><input type="number" class="item-price" value="0" min="0" oninput="calcInvoice()"></td>
        <td class="item-total">0.00</td>
        <td class="no-print"><button onclick="removeRow(this)" style="color:red;background:none;border:none;cursor:pointer;">✖</button></td>
    `;
    tbody.appendChild(tr);
}

function removeRow(btn) {
    if (document.querySelectorAll("#items-body tr").length > 1) {
        btn.closest("tr").remove();
        calcInvoice();
    }
}

function calcInvoice() {
    let grandTotal = 0;
    document.querySelectorAll("#items-body tr").forEach(row => {
        const qty = parseFloat(row.querySelector(".item-qty").value) || 0;
        const price = parseFloat(row.querySelector(".item-price").value) || 0;
        const total = qty * price;
        row.querySelector(".item-total").innerText = total.toFixed(2);
        grandTotal += total;
    });
    document.getElementById("grand-total").innerText = grandTotal.toFixed(2);
}

async function saveDocument() {
    const docType = document.getElementById("doc-type").value;
    const client = document.getElementById("doc-client").value.trim();
    const empName = document.getElementById("emp-name").value.trim() || "الإدارة";
    if (!client) return alert("⚠️ يرجى إدخال اسم العميل.");

    const items = [];
    document.querySelectorAll("#items-body tr").forEach(row => {
        const name = row.querySelector(".item-name").value.trim();
        const qty = parseFloat(row.querySelector(".item-qty").value) || 0;
        const price = parseFloat(row.querySelector(".item-price").value) || 0;
        if (name) items.push({ name, qty, price, total: qty * price });
    });

    const payload = {
        employeeName: empName,
        deviceID: deviceID,
        department: docType,
        details: {
            "العميل": client,
            "الأصناف": items,
            "الإجمالي_النهائي": document.getElementById("grand-total").innerText + " ج.م"
        }
    };
    await sendToDrive(payload);
}

async function saveReceipt() {
    const from = document.getElementById("rec-from").value.trim();
    const amount = document.getElementById("rec-amount").value;
    const reason = document.getElementById("rec-reason").value.trim();
    const empName = document.getElementById("emp-name").value.trim() || "الإدارة";

    if (!from || !amount) return alert("⚠️ يرجى إدخال اسم الدافع والمبلغ.");

    const payload = {
        employeeName: empName,
        deviceID: deviceID,
        department: "إيصال استلام نقدية",
        details: {
            "استلمنا_من": from,
            "المبلغ": amount + " ج.م",
            "البيان": reason
        }
    };
    await sendToDrive(payload);
}

function calcProduction() {
    const now = new Date().toLocaleString("ar-EG");
    const dtInput = document.getElementById("shift-datetime");
    if (dtInput && !dtInput.value) dtInput.value = now;

    const total = parseFloat(document.getElementById("w-total").value) || 0;
    const product = parseFloat(document.getElementById("w-product").value) || 0;
    const waste = parseFloat(document.getElementById("w-waste").value) || 0;

    const warning = document.getElementById("prod-warning");
    warning.style.display = (product + waste > total && total > 0) ? "block" : "none";

    const wash = Math.max(0, total - (product + waste));
    const pctProduct = total > 0 ? ((product / total) * 100).toFixed(2) : 0;
    const pctWaste = total > 0 ? ((waste / total) * 100).toFixed(2) : 0;
    const pctWash = total > 0 ? ((wash / total) * 100).toFixed(2) : 0;

    document.getElementById("pct-product").innerText = pctProduct + "%";
    document.getElementById("kg-product").innerText = product + " كجم";
    document.getElementById("pct-waste").innerText = pctWaste + "%";
    document.getElementById("kg-waste").innerText = waste + " كجم";
    document.getElementById("pct-wash").innerText = pctWash + "%";
    document.getElementById("kg-wash").innerText = wash.toFixed(2) + " كجم";
}


async function saveProduction() {
    const total = parseFloat(document.getElementById("w-total").value) || 0;
    const engineer = document.getElementById("shift-engineer").value.trim();
    const dt = document.getElementById("shift-datetime").value || new Date().toLocaleString("ar-EG");

    if (total <= 0) return alert("⚠️ يرجى إدخال وزن الخام الداخل أولاً.");
    if (!engineer) return alert("⚠️ يرجى إدخال اسم مهندس الوردية.");

    const empName = document.getElementById("emp-name").value.trim() || engineer;
    const payload = {
        employeeName: empName,
        deviceID: deviceID,
        department: "تقرير إنتاج وغسيل",
        details: {
            "مهندس_الوردية": engineer,
            "وقت_وتاريخ_الاستخراج": dt,
            "وزن_الخام": total + " كجم",
            "المنتج_الصافي": document.getElementById("kg-product").innerText + " (" + document.getElementById("pct-product").innerText + ")",
            "الهالك": document.getElementById("kg-waste").innerText + " (" + document.getElementById("pct-waste").innerText + ")",
            "غسيل_وشوائب": document.getElementById("kg-wash").innerText + " (" + document.getElementById("pct-wash").innerText + ")"
        }
    };
    await sendToDrive(payload);
}

// --- نظام الحفظ بدون إنترنت (Offline Queue) ---
function getOfflineQueue() {
    return JSON.parse(localStorage.getItem("factory_offline_queue") || "[]");
}

function saveToOfflineQueue(payload) {
    const queue = getOfflineQueue();
    payload.offlineSavedAt = new Date().toLocaleString("ar-EG");
    queue.push(payload);
    localStorage.setItem("factory_offline_queue", JSON.stringify(queue));
    updateOfflineBanner();
}

function updateOfflineBanner() {
    const queue = getOfflineQueue();
    const banner = document.getElementById("offline-banner");
    const text = document.getElementById("offline-count-text");
    if (!banner) return;

    if (queue.length > 0) {
        banner.style.display = "flex";
        text.innerText = `⚠️ يوجد (${queue.length}) مستند محفوظ على الجهاز في انتظار عودة الإنترنت للرفع إلى Drive.`;
    } else {
        banner.style.display = "none";
    }
}

async function sendToDrive(payload) {
    const saveBtns = document.querySelectorAll(".btn-save");
    const originalTexts = Array.from(saveBtns).map(btn => btn.innerText);

    saveBtns.forEach(btn => {
        btn.disabled = true;
        btn.style.opacity = "0.6";
        btn.innerText = "⏳ جاري الحفظ...";
    });

    // إذا كان الجهاز غير متصل بالإنترنت أصلاً
    if (!navigator.onLine) {
        saveToOfflineQueue(payload);
        clearCurrentForm();
        alert("📴 لا يوجد اتصال بالإنترنت: تم حفظ المستند بأمان على ذاكرة الجهاز، وسيُرفع تلقائياً إلى Google Drive فور عودة الشبكة.");
        resetSaveButtons(saveBtns, originalTexts);
        return;
    }

    try {
        const res = await fetch(GOOGLE_SCRIPT_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
        });
        const result = await res.json();

        if (result.success) {
            alert("✅ تم الحفظ في Google Drive بنجاح!");
            clearCurrentForm();
        } else {
            // في حال خطأ من السيرفر نحفظه محلياً أيضاً للأمان
            saveToOfflineQueue(payload);
            clearCurrentForm();
            alert("⚠️ تعذر الوصول للسحابة حالياً، تم حفظ المستند محلياً في قائمة الانتظار لرفعه لاحقاً.");
        }
    } catch (e) {
        saveToOfflineQueue(payload);
        clearCurrentForm();
        alert("📴 انقطع الاتصال بالخادم: تم حفظ المستند محلياً بأمان، وسيُرفع تلقائياً عند استقرار الإنترنت.");
    } finally {
        resetSaveButtons(saveBtns, originalTexts);
    }
}

function resetSaveButtons(btns, texts) {
    btns.forEach((btn, i) => {
        btn.disabled = false;
        btn.style.opacity = "1";
        btn.innerText = texts[i];
    });
}

// دالة رفع المستندات المعلقة تلقائياً أو يدوياً
let isSyncing = false;
async function syncOfflineQueue() {
    if (isSyncing || !navigator.onLine) return;
    let queue = getOfflineQueue();
    if (queue.length === 0) return;

    isSyncing = true;
    const text = document.getElementById("offline-count-text");
    if (text) text.innerText = "🔄 جاري مزامنة ورفع المستندات المعلقة إلى Google Drive...";

    const remaining = [];
    for (const item of queue) {
        try {
            const res = await fetch(GOOGLE_SCRIPT_URL, {
                method: "POST",
                headers: { "Content-Type": "text/plain;charset=utf-8" },
                body: JSON.stringify(item)
            });
            const result = await res.json();
            if (!result.success) remaining.push(item);
        } catch (e) {
            remaining.push(item);
        }
    }

    localStorage.setItem("factory_offline_queue", JSON.stringify(remaining));
    isSyncing = false;
    updateOfflineBanner();

    if (remaining.length === 0) {
        alert("✅ تمت مزامنة جميع المستندات المعلقة مع Google Drive بنجاح!");
    }
}

// مراقبة عودة الإنترنت وتشغيل المزامنة تلقائياً عند فتح التطبيق
window.addEventListener("online", syncOfflineQueue);
window.addEventListener("load", () => {
    updateOfflineBanner();
    if (navigator.onLine) syncOfflineQueue();
});



// دالة تفريغ الخانات بعد نجاح الإرسال فقط
function clearCurrentForm() {
    // تفريغ الفاتورة / عرض السعر
    document.getElementById("doc-client").value = "";
    document.getElementById("items-body").innerHTML = `
        <tr>
            <td><input type="text" class="item-name" placeholder="اسم الصنف"></td>
            <td><input type="number" class="item-qty" value="1" min="0" oninput="calcInvoice()"></td>
            <td><input type="number" class="item-price" value="0" min="0" oninput="calcInvoice()"></td>
            <td class="item-total">0.00</td>
            <td class="no-print"><button onclick="removeRow(this)" style="color:red;background:none;border:none;cursor:pointer;">✖</button></td>
        </tr>
    `;
    calcInvoice();

    // تفريغ إيصال استلام النقدية
    document.getElementById("rec-from").value = "";
    document.getElementById("rec-amount").value = "";
    document.getElementById("rec-reason").value = "";

    // تفريغ حاسبة الإنتاج (مع إبقاء اسم مهندس الوردية وتحديث الوقت)
    document.getElementById("w-total").value = "";
    document.getElementById("w-product").value = "";
    document.getElementById("w-waste").value = "";
    const dtInput = document.getElementById("shift-datetime");
    if (dtInput) dtInput.value = new Date().toLocaleString("ar-EG");
    calcProduction();
}


async function loadData() {
    const containers = ["invoices-list", "quotes-list", "receipts-list", "production-list"];
    containers.forEach(id => {
        const el = document.getElementById(id);
        if (el) el.innerHTML = "⏳ جاري التحميل...";
    });

    try {
        const res = await fetch(GOOGLE_SCRIPT_URL);
        allRecords = await res.json();

        let invHtml = "", quoHtml = "", recHtml = "", prodHtml = "";

        allRecords.forEach((rec, index) => {
            let tableContent = `<table class="mini-table">`;
            for (const [key, val] of Object.entries(rec.details || {})) {
                if (Array.isArray(val)) {
                    tableContent += `<tr><td colspan="2" style="padding:0;">
                        <table class="mini-table" style="margin:0; border:none;">
                            <tr><th>الصنف</th><th>الكمية</th><th>السعر</th><th>الإجمالي</th></tr>
                            ${val.map(i => `<tr><td>${i.name}</td><td>${i.qty}</td><td>${i.price}</td><td>${i.total}</td></tr>`).join("")}
                        </table>
                    </td></tr>`;
                } else {
                    tableContent += `<tr><th>${key.replace(/_/g, " ")}</th><td>${val}</td></tr>`;
                }
            }
            tableContent += `</table>`;

            const cardHtml = `
                <div class="record-card" id="card-${index}">
                    <button class="delete-x-btn" title="حذف المستند" onclick="confirmAndDeleteRecord(${index})">X</button>
                    <div class="company-header" style="border-bottom:1px solid #444; padding-bottom:5px; margin-bottom:8px;">
                        <img src="logo.png" alt="Logo" style="max-height:45px;" onerror="this.style.display='none'">
                        <div style="color: var(--gold); font-weight: bold; font-size: 15px;">📌 ${rec.department}</div>
                    </div>
                    <div style="font-size: 11px; color: #8fa1b3; margin-bottom: 6px; text-align:center;">🕒 ${rec.timestamp} | 👤 ${rec.employeeName}</div>
                    ${tableContent}
                    <button class="print-card-btn" onclick="printSingleCard(${index})">🖨️ طباعة هذا المستند</button>
                </div>
            `;

            if (rec.department === "فاتورة مبيعات") invHtml += cardHtml;
            else if (rec.department === "عرض سعر") quoHtml += cardHtml;
            else if (rec.department === "إيصال استلام نقدية") recHtml += cardHtml;
            else if (rec.department === "تقرير إنتاج وغسيل") prodHtml += cardHtml;
        });

        document.getElementById("invoices-list").innerHTML = invHtml || "<p style='text-align:center;color:#777;'>لا توجد فواتير</p>";
        document.getElementById("quotes-list").innerHTML = quoHtml || "<p style='text-align:center;color:#777;'>لا توجد عروض أسعار</p>";
        document.getElementById("receipts-list").innerHTML = recHtml || "<p style='text-align:center;color:#777;'>لا توجد إيصالات</p>";
        document.getElementById("production-list").innerHTML = prodHtml || "<p style='text-align:center;color:#777;'>لا توجد تقارير إنتاج</p>";

    } catch (e) {
        containers.forEach(id => {
            const el = document.getElementById(id);
            if (el) el.innerHTML = "<p style='color:var(--red);'>❌ فشل تحميل البيانات.</p>";
        });
    }
}

function printSingleCard(index) {
    const card = document.getElementById(`card-${index}`).cloneNode(true);
    const printArea = document.getElementById("single-print-area");
    printArea.innerHTML = "";
    printArea.appendChild(card);

    document.body.classList.add("printing-single");
    window.print();
    document.body.classList.remove("printing-single");
}
