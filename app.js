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
    const total = parseFloat(document.getElementById("w-total").value) || 0;
    const product = parseFloat(document.getElementById("w-product").value) || 0;
    const waste = parseFloat(document.getElementById("w-waste").value) || 0;

    const warning = document.getElementById("prod-warning");
    if (product + waste > total && total > 0) {
        warning.style.display = "block";
    } else {
        warning.style.display = "none";
    }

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
    if (total <= 0) return alert("⚠️ يرجى إدخال وزن الخام الداخل أولاً.");

    const empName = document.getElementById("emp-name").value.trim() || "الإدارة";
    const payload = {
        employeeName: empName,
        deviceID: deviceID,
        department: "تقرير إنتاج وغسيل",
        details: {
            "وزن_الخام": total + " كجم",
            "المنتج_الصافي": document.getElementById("kg-product").innerText + " (" + document.getElementById("pct-product").innerText + ")",
            "الهالك": document.getElementById("kg-waste").innerText + " (" + document.getElementById("pct-waste").innerText + ")",
            "غسيل_وشوائب": document.getElementById("kg-wash").innerText + " (" + document.getElementById("pct-wash").innerText + ")"
        }
    };
    await sendToDrive(payload);
}

async function sendToDrive(payload) {
    try {
        const res = await fetch(GOOGLE_SCRIPT_URL, {
            method: "POST",
            headers: { "Content-Type": "text/plain;charset=utf-8" },
            body: JSON.stringify(payload)
        });
        const result = await res.json();
        if (result.success) {
            alert("✅ تم الحفظ في Google Drive بنجاح!");
        } else {
            alert("❌ خطأ أثناء الحفظ: " + result.error);
        }
    } catch (e) {
        alert("❌ تعذر الاتصال بالخادم، تأكد من اتصال الإنترنت.");
    }
}

async function loadData() {
    const container = document.getElementById("records-container");
    container.innerHTML = "⏳ جاري جلب السجلات من Google Drive...";
    try {
        const res = await fetch(GOOGLE_SCRIPT_URL);
        allRecords = await res.json();
        if (!allRecords || allRecords.length === 0) {
            container.innerHTML = "<p>لا توجد مستندات محفوظة حتى الآن.</p>";
            return;
        }

        container.innerHTML = allRecords.map((rec, index) => {
            let detailsHtml = "";
            for (const [key, val] of Object.entries(rec.details || {})) {
                if (Array.isArray(val)) {
                    detailsHtml += `<div><strong>${key}:</strong><ul>` + val.map(i => `<li>${i.name} (${i.qty} × ${i.price} = ${i.total})</li>`).join("") + `</ul></div>`;
                } else {
                    detailsHtml += `<div><strong>${key.replace(/_/g, " ")}:</strong> ${val}</div>`;
                }
            }

            return `
                <div class="record-card">
                    <button class="delete-x-btn" title="حذف المستند" onclick="confirmAndDeleteRecord(${index})">X</button>
                    <div style="color: var(--gold); font-weight: bold; font-size: 17px; margin-bottom: 5px;">📌 ${rec.department}</div>
                    <div style="font-size: 12px; color: #8fa1b3; margin-bottom: 10px;">🕒 ${rec.timestamp} | 👤 ${rec.employeeName} | 📱 ${rec.deviceID}</div>
                    <div style="line-height: 1.7;">${detailsHtml}</div>
                </div>
            `;
        }).join("");
    } catch (e) {
        container.innerHTML = "<p style='color:var(--red);'>❌ فشل تحميل البيانات من السحابة.</p>";
    }
}
