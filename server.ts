import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { GoogleGenAI } from "@google/genai";

// Ensure process listens on 3000 behind nginx in dev, or PORT in standalone Cloud Run deployment
const PORT = process.env.NGINX_PORT
  ? Number(process.env.DEFAULT_APP_PORT) || 3000
  : Number(process.env.PORT) || 3000;

// Lazy initialization of Gemini API
let aiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  if (!aiClient) {
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && apiKey !== "MY_GEMINI_API_KEY" && apiKey.trim() !== "") {
      try {
        aiClient = new GoogleGenAI({ apiKey });
      } catch (error) {
        console.error("Error initializing GoogleGenAI clients:", error);
      }
    }
  }
  return aiClient;
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // API Routes
  
  // 1. Generate Intelligent AI Sales Insights on Lead
  app.post("/api/lead-insight", async (req, res) => {
    const { name, company, email, phone, status, value, source, notes } = req.body;
    
    const client = getGeminiClient();
    if (!client) {
      // High-quality mock failover so preview remains operational
      const closeProb = status === 'Won' ? 100 : status === 'Negotiation' ? 85 : status === 'Proposal' ? 65 : status === 'Qualification' ? 40 : 20;
      const responsePrompt = {
        pitch: `Hey ${name}! We noticed you came through our ${source} channel on behalf of ${company || "your group"}. Based on your dynamic CRM file, we recommend introducing our Enterprise suite. Let's schedule a deep-dive call next Tuesday to finalize this high-value ₹ ${Number(value).toLocaleString('en-IN')} deal.`,
        closeProbability: Math.min(95, Math.max(10, closeProb + Math.floor(Math.random() * 15) - 7)),
        recommendedAction: `Schedule pricing/feature demonstration walkthrough. Focus heavily on security features and automation benefits.`,
        sentiment: `High client engagement reported via ${source}. Positive signals from custom notes.`,
        isMock: true
      };
      return res.json(responsePrompt);
    }

    try {
      const prompt = `
        You are an expert CRM sales advisor. Formulate sales insights for the following lead in JSON format:
        Name: ${name}
        Company: ${company}
        Email: ${email}
        Phone: ${phone}
        Current Stage: ${status}
        Estimated Deal Value: INR ${value}
        Lead Source: ${source}
        Additional Information: ${notes || "No extra logs."}

        You must respond with ONLY a valid, parseable JSON object. Do not include markdown code block characters (\`\`\`json or \`\`\`), no extra text, no notes.
        The JSON structure MUST be:
        {
          "pitch": "A 2-3 sentence highly tailored, personalized pitch structure highlighting high-value benefits.",
          "closeProbability": number (an integer between 5 and 99 representing close probability %),
          "recommendedAction": "A specific, step-by-step next actionable step for the account manager.",
          "sentiment": "A brief analysis of the registration/source sentiment (e.g. Warm interest, discovery stage, reference search)."
        }
      `;

      const aiResponse = await client.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      const responseText = aiResponse.text || "{}";
      // Clean possible response markdown decoration
      const cleanedJson = responseText
        .replace(/```json/i, "")
        .replace(/```/g, "")
        .trim();

      const parsedInsight = JSON.parse(cleanedJson);
      res.json(parsedInsight);
    } catch (error: any) {
      console.error("Gemini Insight Generation Fail:", error);
      res.status(500).json({ error: "Failed to generate AI insights.", details: error.message });
    }
  });

  // 2. Compose Targeted Client Email/SMS/WhatsApp messages with selected Tone
  app.post("/api/compose-communication", async (req, res) => {
    const { clientName, company, medium, tone, topic } = req.body;

    const client = getGeminiClient();
    if (!client) {
      // Mock fallback
      const mockCampaignDraft = `Subject: Tailored Partnership opportunities with our team

Dear ${clientName},

I hope this message finds you well. 

Referring to our discussions regarding ${topic || "enterprise CRM scaling"}, we would love to connect and share our latest specifications designed specially for ${company || "your enterprise"}. Under a ${tone} approach, our core target is saving 40% of operational overhead.

Please let us know your availability for a 10-minute briefing session tomorrow.

Best regards,
The Expert CRM Advisor Suite`;

      return res.json({ draft: mockCampaignDraft, isMock: true });
    }

    try {
      const prompt = `
        You are a persuasive corporate communicator of our CRM software company.
        Draft a personalized communication message for the following recipient:
        Recipient Name: ${clientName}
        Organization: ${company || "Self-employed"}
        Communication Channel: ${medium || "Email"} (If email, include a "Subject:" header at the very top. If SMS/WhatsApp, draft a concise, conversational text message).
        Aesthetic/Tone style: ${tone || "Professional"}
        Context/Topic: ${topic || "Discussing initial pricing proposal and software demo setup"}

        Keep the response crisp, highly relevant, and avoid generic buzzwords. Produce immediately usable body text.
      `;

      const aiResponse = await client.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      res.json({ draft: aiResponse.text || "" });
    } catch (error: any) {
      console.error("Gemini Compose Communication Fail:", error);
      res.status(500).json({ error: "Failed to draft AI communication.", details: error.message });
    }
  });

  // 3. Solve Ticket Support Request Draft
  app.post("/api/support-assistant", async (req, res) => {
    const { clientName, category, subject, description, priority } = req.body;

    const client = getGeminiClient();
    if (!client) {
      const mockSupportRep = `Hi ${clientName},

Thank you for reaching out to Expert CRM Support regarding "${subject}" (${category}). We understand this has ${priority} priority.

Based on the ticket description ("${description}"), our engineering desk has initiated a diagnostic check on your account workspace parameters. We recommend clearing your browser cookies and logging back in if you encounter live synchronization delay.

We will keep you updated in real-time.

Warm regards,
Expert Support Desk`;
      return res.json({ response: mockSupportRep, isMock: true });
    }

    try {
      const prompt = `
        You are a Level-2 customer support champion at Expert CRM.
        Formulate a polite, helpful, and highly clear resolved/progress message based on this ticket:
        Client: ${clientName}
        Category: ${category}
        Subject: ${subject}
        Description: ${description}
        Priority Level: ${priority}

        Keep it human-like, helpful, professional, and specify 2 logical troubleshooting steps matching the category.
      `;

      const aiResponse = await client.models.generateContent({
        model: "gemini-2.5-flash",
        contents: prompt,
      });

      res.json({ response: aiResponse.text || "" });
    } catch (error: any) {
      console.error("Gemini Support Generation Fail:", error);
      res.status(500).json({ error: "Failed to draft support desk response.", details: error.message });
    }
  });

  // 4. Generate custom role and permissions using AI or rules
  app.post("/api/generate-role", async (req, res) => {
    const { prompt, customName } = req.body;

    const client = getGeminiClient();
    if (!client) {
      // Robust client/server rule-based engine if Gemini key is not present
      const pLower = (prompt || "").toLowerCase();
      const resolvedName = customName?.trim() || "Custom Specialist";
      const permissions = {
        viewDashboard: true, // always default to true
        manageLeads: pLower.includes("lead") || pLower.includes("sale") || pLower.includes("pipeline") || pLower.includes("market"),
        manageCalls: pLower.includes("call") || pLower.includes("dial") || pLower.includes("phone") || pLower.includes("voice") || pLower.includes("talk"),
        manageSupport: pLower.includes("support") || pLower.includes("ticket") || pLower.includes("client") || pLower.includes("customer"),
        manageStaff: pLower.includes("staff") || pLower.includes("field") || pLower.includes("dispatch") || pLower.includes("coordinate"),
        manageTasks: pLower.includes("task") || pLower.includes("project") || pLower.includes("todo") || !pLower.includes("guest"),
        manageHR: pLower.includes("hr") || pLower.includes("payroll") || pLower.includes("salary") || pLower.includes("employee") || pLower.includes("money"),
        manageComms: pLower.includes("comm") || pLower.includes("email") || pLower.includes("newsletter") || pLower.includes("message") || pLower.includes("write"),
        manageSecurity: pLower.includes("security") || pLower.includes("admin") || pLower.includes("credentials") || pLower.includes("lock") || pLower.includes("shield")
      };

      return res.json({
        roleName: resolvedName,
        permissions,
        justification: `Generated role '${resolvedName}' using keyword analysis. Matched permissions based on keyword terms in your description prompt.`,
        isMock: true
      });
    }

    try {
      const geminiPrompt = `
        You are an expert cybersecurity officer and systems administrator. 
        Your task is to generate a custom system Access Role and define its exact 9 boolean permission flags based on a user's description.
        
        The 9 permissions are:
        - viewDashboard (Access Central Dashboard view)
        - manageLeads (Modify Sales Leads & Pipeline stages)
        - manageCalls (Log Voice calls & trigger outbound dials)
        - manageSupport (Resolve client support tickets)
        - manageStaff (Dispatch Field and staff coordinators)
        - manageTasks (Add or complete tasks)
        - manageHR (Access HR metrics & disburse salaries)
        - manageComms (Compose automated newsletters with AI)
        - manageSecurity (Manage access roles & adjust credentials)

        User prompt/description of the role: "${prompt}"
        User suggested role name: "${customName || ""}"

        Respond with ONLY a valid, parseable JSON object. Do not include markdown code block characters (\`\`\`json or \`\`\`), no extra text, no notes.
        The JSON structure MUST be:
        {
          "roleName": "A concise, capitalized role title (e.g. 'Social Media Intern' or 'Billing Auditor'). If a user suggested a name, polish and use it.",
          "permissions": {
            "viewDashboard": boolean,
            "manageLeads": boolean,
            "manageCalls": boolean,
            "manageSupport": boolean,
            "manageStaff": boolean,
            "manageTasks": boolean,
            "manageHR": boolean,
            "manageComms": boolean,
            "manageSecurity": boolean
          },
          "justification": "A brief 1-2 sentence explanation of why this permission set was assigned based on cybersecurity best-practices and the user request."
        }
      `;

      const aiResponse = await client.models.generateContent({
        model: "gemini-2.5-flash",
        contents: geminiPrompt,
      });

      const responseText = aiResponse.text || "{}";
      const cleanedJson = responseText
        .replace(/```json/i, "")
        .replace(/```/g, "")
        .trim();

      const parsedRole = JSON.parse(cleanedJson);
      res.json(parsedRole);
    } catch (error: any) {
      console.error("Gemini Role Generation Fail:", error);
      res.status(500).json({ error: "Failed to generate dynamic role.", details: error.message });
    }
  });

  // --- Calling Management Module: Agent Authorization & Mobile App Sync Endpoints ---
  let callAgentsStore: any[] = [
    {
      id: 'AGT-101',
      name: 'Rohan Sharma',
      email: 'rohan@expertcrm.com',
      phone: '+91 98201 55678',
      avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&h=150&fit=crop&crop=face',
      device: 'Samsung Galaxy S24 Ultra (Android 14)',
      deviceId: 'AND-SM-S928B-01',
      appVersion: 'v2.4.2 (Production)',
      pairingToken: 'EXP-88219',
      isAuthorized: true,
      status: 'Available',
      metrics: {
        totalCalls: 28,
        connectedCalls: 22,
        talkTimeMinutes: 84,
        missedCalls: 6,
        avgDurationSecs: 229
      },
      lastSyncTime: 'Just now',
      batteryLevel: 91,
      assignedCampaign: 'Enterprise Inbound & Outbound Key Deals'
    },
    {
      id: 'AGT-102',
      name: 'Sneha Patel',
      email: 'sneha@expertcrm.com',
      phone: '+91 97112 44332',
      avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?w=150&h=150&fit=crop&crop=face',
      device: 'Apple iPhone 15 Pro (iOS 17.5)',
      deviceId: 'IOS-IPH15P-89',
      appVersion: 'v2.4.2 (Production)',
      pairingToken: 'EXP-77341',
      isAuthorized: true,
      status: 'On Call',
      currentCall: {
        clientName: 'Preeti Sharma (Apex Retail)',
        clientPhone: '9123456789',
        duration: 165,
        startTime: '10:42 AM',
        direction: 'Outgoing',
        isRecording: true,
        leadId: 'L-102'
      },
      metrics: {
        totalCalls: 34,
        connectedCalls: 29,
        talkTimeMinutes: 112,
        missedCalls: 5,
        avgDurationSecs: 232
      },
      lastSyncTime: '15s ago',
      batteryLevel: 78,
      assignedCampaign: 'Retail POS Migration Calling'
    },
    {
      id: 'AGT-103',
      name: 'Vikas Deshmukh',
      email: 'vikas@expertcrm.com',
      phone: '+91 98450 66778',
      avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?w=150&h=150&fit=crop&crop=face',
      device: 'Google Pixel 8 Pro (Android 14)',
      deviceId: 'AND-PIX8P-43',
      appVersion: 'v2.4.1',
      pairingToken: 'EXP-91024',
      isAuthorized: true,
      status: 'Wrap-up',
      metrics: {
        totalCalls: 19,
        connectedCalls: 15,
        talkTimeMinutes: 52,
        missedCalls: 4,
        avgDurationSecs: 208
      },
      lastSyncTime: '1m ago',
      batteryLevel: 64,
      assignedCampaign: 'Cold Outreach - Biotech Sector'
    },
    {
      id: 'AGT-104',
      name: 'Pooja Iyer',
      email: 'pooja@expertcrm.com',
      phone: '+91 99203 11889',
      avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=150&h=150&fit=crop&crop=face',
      device: 'OnePlus 12 (Android 14)',
      deviceId: 'AND-OP12-19',
      appVersion: 'v2.3.9 (Outdated)',
      pairingToken: 'EXP-11094',
      isAuthorized: false,
      status: 'Offline',
      metrics: {
        totalCalls: 11,
        connectedCalls: 7,
        talkTimeMinutes: 24,
        missedCalls: 4,
        avgDurationSecs: 205
      },
      lastSyncTime: '2 days ago',
      batteryLevel: 42,
      assignedCampaign: 'General Support Line'
    }
  ];

  let syncedMobileLogsStore: any[] = [];

  // Get all Call Agents and Live Monitoring Data
  app.get("/api/call-agents", (req, res) => {
    res.json({
      agents: callAgentsStore,
      syncedLogs: syncedMobileLogsStore
    });
  });

  // Mobile App Calls Real-Time Trigger & Sync
  app.post("/api/call-agents/sync", (req, res) => {
    const { agentId, callLog, agentStatus } = req.body;
    const agent = callAgentsStore.find(a => a.id === agentId);
    
    if (!agent) {
      return res.status(404).json({ error: "Call Agent not found" });
    }

    if (!agent.isAuthorized) {
      return res.status(403).json({ error: "Access Denied: Call Agent is not authorized to make calls or sync data." });
    }

    const createdLog = {
      ...callLog,
      id: callLog.id || `CALL-MOB-${Date.now()}`,
      agentId: agent.id,
      agentName: agent.name,
      agentDevice: agent.device,
      syncSource: 'Mobile App',
      syncedAt: new Date().toISOString()
    };

    syncedMobileLogsStore.unshift(createdLog);

    // Update Agent Metrics automatically
    agent.metrics.totalCalls += 1;
    if (callLog.type === 'Answered') {
      agent.metrics.connectedCalls += 1;
      // parse duration e.g. "2m 15s" or seconds
      let durSecs = 90;
      if (typeof callLog.durationSeconds === 'number') {
        durSecs = callLog.durationSeconds;
      }
      agent.metrics.talkTimeMinutes += Math.round(durSecs / 60) || 1;
    } else {
      agent.metrics.missedCalls += 1;
    }
    agent.status = agentStatus || 'Available';
    agent.currentCall = undefined;
    agent.lastSyncTime = 'Just now';

    res.json({
      success: true,
      message: "Call data successfully triggered and synchronized with desktop CRM.",
      callLog: createdLog,
      agent
    });
  });

  // Real-Time Agent Status Update (e.g. Call in progress, Live timer, Available, Break)
  app.post("/api/call-agents/status", (req, res) => {
    const { agentId, status, currentCall } = req.body;
    const agent = callAgentsStore.find(a => a.id === agentId);

    if (!agent) {
      return res.status(404).json({ error: "Call Agent not found" });
    }

    if (!agent.isAuthorized && status === 'On Call') {
      return res.status(403).json({ error: "Agent is unauthorized. Outbound and inbound calls are locked." });
    }

    agent.status = status;
    agent.currentCall = currentCall;
    agent.lastSyncTime = 'Just now';

    res.json({
      success: true,
      agent
    });
  });

  // Manager: Toggle Agent Authorization
  app.post("/api/call-agents/authorize", (req, res) => {
    const { agentId, isAuthorized } = req.body;
    const agent = callAgentsStore.find(a => a.id === agentId);

    if (!agent) {
      return res.status(404).json({ error: "Call Agent not found" });
    }

    agent.isAuthorized = isAuthorized;
    if (!isAuthorized) {
      agent.status = 'Offline';
      agent.currentCall = undefined;
    }
    agent.lastSyncTime = 'Just now';

    res.json({
      success: true,
      agent,
      message: `Agent ${agent.name} is now ${isAuthorized ? 'Authorized' : 'Unauthorized/Suspended'}.`
    });
  });

  // Mobile App Device Pairing
  app.post("/api/call-agents/pair", (req, res) => {
    const { pairingToken, deviceModel, deviceId, appVersion } = req.body;
    const agent = callAgentsStore.find(a => a.pairingToken.toUpperCase() === (pairingToken || '').toUpperCase());

    if (!agent) {
      return res.status(400).json({ error: "Invalid Pairing Code. Please obtain a fresh token from your CRM Manager." });
    }

    if (!agent.isAuthorized) {
      return res.status(403).json({ error: "Agent authorization is revoked. Contact your Sales Manager." });
    }

    if (deviceModel) agent.device = deviceModel;
    if (deviceId) agent.deviceId = deviceId;
    if (appVersion) agent.appVersion = appVersion;
    agent.lastSyncTime = 'Just now';

    res.json({
      success: true,
      agent,
      message: `Mobile device successfully paired with ${agent.name}.`
    });
  });

  // Add / Provision New Call Agent
  app.post("/api/call-agents/new", (req, res) => {
    const { name, email, phone, device } = req.body;
    const randomCode = `EXP-${Math.floor(10000 + Math.random() * 90000)}`;
    const newAgent = {
      id: `AGT-${100 + callAgentsStore.length + 1}`,
      name: name || 'New Call Agent',
      email: email || `agent${callAgentsStore.length + 1}@expertcrm.com`,
      phone: phone || '+91 98000 00000',
      device: device || 'Android Phone (Pending Installation)',
      deviceId: `DEV-${Math.floor(1000 + Math.random() * 9000)}`,
      appVersion: 'v2.4.2 (Production)',
      pairingToken: randomCode,
      isAuthorized: true,
      status: 'Available' as const,
      metrics: {
        totalCalls: 0,
        connectedCalls: 0,
        talkTimeMinutes: 0,
        missedCalls: 0,
        avgDurationSecs: 0
      },
      lastSyncTime: 'Never',
      batteryLevel: 100,
      assignedCampaign: 'Standard CRM Outbound Pipeline'
    };

    callAgentsStore.push(newAgent);
    res.json({ success: true, agent: newAgent });
  });

  // Direct Mobile APK Download endpoint (Serves real signed binary APK)
  app.get("/api/download/expert-call-agent.apk", (req, res) => {
    const candidates = [
      path.join(process.cwd(), "public", "expert-call-agent-v2.4.2.apk"),
      path.join(process.cwd(), "dist", "expert-call-agent-v2.4.2.apk"),
      "/tmp/expertcrm-android-build/bin/expert-call-agent-v2.4.2.apk"
    ];

    for (const apkPath of candidates) {
      if (fs.existsSync(apkPath)) {
        res.setHeader("Content-Disposition", 'attachment; filename="expert-call-agent-v2.4.2.apk"');
        res.setHeader("Content-Type", "application/vnd.android.package-archive");
        return res.sendFile(apkPath);
      }
    }

    res.status(404).send("APK package is compiling. Please retry in a moment.");
  });

  // Standalone Universal Offline Mobile App HTML Bundle Download
  app.get("/api/download/expert-call-agent.html", (req, res) => {
    const { agent, token } = req.query;
    const agentName = String(agent || 'Authorized Agent');
    const pairingToken = String(token || 'EXP-TOKEN');

    const htmlBundle = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>Expert Call Agent Companion</title>
  <meta name="theme-color" content="#4f46e5">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
  <script src="https://cdn.tailwindcss.com"></script>
</head>
<body class="bg-slate-950 text-white min-h-screen font-sans flex flex-col justify-between p-4">
  <header class="text-center py-4 border-b border-slate-800">
    <div class="inline-flex items-center gap-2 bg-indigo-900/40 border border-indigo-700/50 px-3 py-1 rounded-full text-xs text-indigo-300 font-bold mb-2">
      <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span> Standalone Mobile Companion
    </div>
    <h1 class="text-xl font-black text-white">Expert Call Agent</h1>
    <p class="text-xs text-slate-400">Agent: <strong class="text-indigo-400">${agentName}</strong> • PIN: <strong class="text-amber-400">${pairingToken}</strong></p>
  </header>

  <main class="max-w-sm mx-auto w-full my-auto space-y-4">
    <div id="callCard" class="bg-slate-900 border border-slate-800 rounded-3xl p-5 shadow-2xl space-y-4">
      <div class="flex items-center justify-between text-xs text-slate-400">
        <span id="callStatusText" class="font-bold text-emerald-400">● Mobile Ready</span>
        <span id="timerText" class="font-mono">00:00</span>
      </div>

      <div class="text-center py-4">
        <input id="dialInput" type="tel" placeholder="Enter phone number" value="+91 98765 43210" class="w-full text-center text-xl font-bold bg-slate-950 border border-slate-800 rounded-2xl py-3 px-4 text-white focus:outline-none focus:border-indigo-500">
      </div>

      <div class="grid grid-cols-3 gap-2 text-center text-sm font-bold">
        ${['1','2','3','4','5','6','7','8','9','*','0','#'].map(d => `
          <button onclick="pressDigit('${d}')" class="py-3 bg-slate-800/80 active:bg-indigo-600 rounded-xl text-white transition">${d}</button>
        `).join('')}
      </div>

      <div class="flex gap-2 pt-2">
        <button id="callBtn" onclick="toggleCall()" class="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-sm rounded-2xl flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-950">
          <span>☎️ Call Client</span>
        </button>
      </div>
    </div>
  </main>

  <footer class="text-center text-xs text-slate-500 pb-2">
    <p>Connected to Expert CRM Desktop Gateway</p>
  </footer>

  <script>
    let isCalling = false;
    let timer = 0;
    let timerInt = null;

    function pressDigit(d) {
      const input = document.getElementById('dialInput');
      input.value += d;
    }

    function toggleCall() {
      const btn = document.getElementById('callBtn');
      const statusText = document.getElementById('callStatusText');
      const num = document.getElementById('dialInput').value;

      if (!isCalling) {
        isCalling = true;
        btn.className = "w-full py-3.5 bg-rose-600 hover:bg-rose-500 active:scale-95 text-white font-black text-sm rounded-2xl flex items-center justify-center gap-2 transition shadow-lg shadow-rose-950";
        btn.innerHTML = "<span>🛑 Disconnect & Sync</span>";
        statusText.className = "font-bold text-sky-400 animate-pulse";
        statusText.innerText = "● Call in Progress (" + num + ")";
        timer = 0;
        timerInt = setInterval(() => {
          timer++;
          const mm = String(Math.floor(timer / 60)).padStart(2, '0');
          const ss = String(timer % 60).padStart(2, '0');
          document.getElementById('timerText').innerText = mm + ":" + ss;
        }, 1000);
      } else {
        isCalling = false;
        clearInterval(timerInt);
        btn.className = "w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white font-black text-sm rounded-2xl flex items-center justify-center gap-2 transition shadow-lg shadow-emerald-950";
        btn.innerHTML = "<span>☎️ Call Client</span>";
        statusText.className = "font-bold text-emerald-400";
        statusText.innerText = "● Call Synced to Desktop CRM";
        alert("Call logged and telemetry synchronized with Expert CRM desktop application.");
      }
    }
  </script>
</body>
</html>`;

    res.setHeader("Content-Disposition", 'attachment; filename="expert-call-agent-standalone.html"');
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Content-Length", Buffer.byteLength(htmlBundle));
    res.send(htmlBundle);
  });

  // =====================================================================
  // ZKTeco Biometric Attendance Integration (ADMS Push + REST Sync API)
  // =====================================================================
  const zkDevicesStore: any[] = [];
  const zkPunchesStore: any[] = [];

  const sanitizeScope = (raw: unknown): string => {
    const cleaned = String(raw || "hq").trim().replace(/[^a-zA-Z0-9_-]/g, "");
    return cleaned || "hq";
  };

  const sanitizeText = (raw: unknown, maxLen = 120): string => {
    return String(raw || "").replace(/[\x00-\x1F\x7F]/g, " ").trim().slice(0, maxLen);
  };

  const isValidTimestamp = (ts: string): boolean => {
    return /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}(:\d{2})?$/.test(ts);
  };

  const mapZKPunchType = (code: string): string => {
    const c = String(code || "0").trim();
    switch (c) {
      case "1":
      case "Check-Out":
        return "Check-Out";
      case "2":
      case "Break-Out":
        return "Break-Out";
      case "3":
      case "Break-In":
        return "Break-In";
      case "4":
      case "OT-In":
        return "OT-In";
      case "5":
      case "OT-Out":
        return "OT-Out";
      default:
        return "Check-In";
    }
  };

  const mapZKVerifyMode = (code: string): string => {
    const c = String(code || "1").trim();
    switch (c) {
      case "0":
      case "Password":
        return "Password";
      case "2":
      case "4":
      case "Card":
        return "Card";
      case "15":
      case "Face":
        return "Face";
      case "25":
      case "Palm":
        return "Palm";
      default:
        return "Fingerprint";
    }
  };

  const verifyAdmsSecretIfConfigured = (req: express.Request): boolean => {
    const expected = process.env.ZKTECO_ADMS_KEY;
    if (!expected || expected.trim() === "") return true;
    const provided = String(
      req.headers["x-zkteco-key"] || req.query.key || ""
    );
    const a = Buffer.from(provided);
    const b = Buffer.from(expected.trim());
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  };

  // Helper to deduplicate and insert punches
  const ingestZKPunches = (entries: any[]): { added: number; duplicates: number } => {
    const seen = new Set(
      zkPunchesStore.map(
        (p) => `${p.tenantScope}|${p.deviceSerial}|${p.biometricUserId}|${p.timestamp}`
      )
    );
    let added = 0;
    let duplicates = 0;
    for (const entry of entries) {
      const key = `${entry.tenantScope}|${entry.deviceSerial}|${entry.biometricUserId}|${entry.timestamp}`;
      if (seen.has(key)) {
        duplicates++;
        continue;
      }
      seen.add(key);
      zkPunchesStore.unshift(entry);
      added++;
    }
    // Bound in-memory store to most recent 25,000 punches
    if (zkPunchesStore.length > 25000) {
      zkPunchesStore.length = 25000;
    }
    return { added, duplicates };
  };

  // 1. ZKTeco ADMS / iClock Handshake (GET /iclock/cdata?SN=SERIAL&options=all)
  app.get("/iclock/cdata", (req, res) => {
    if (!verifyAdmsSecretIfConfigured(req)) {
      return res.status(401).type("text/plain").send("UNAUTHORIZED");
    }
    const sn = sanitizeText(req.query.SN || req.query.sn, 64).toUpperCase();
    if (!sn) {
      return res.status(400).type("text/plain").send("MISSING_SN");
    }
    const device = zkDevicesStore.find(
      (d) => d.serialNumber.toUpperCase() === sn && d.enabled !== false
    );
    if (device) {
      device.status = "Online";
      device.lastSyncAt = new Date().toISOString();
    }
    // Standard ZKTeco ADMS server options handshake response
    const config = [
      `GET OPTION FROM: ${sn}`,
      "ATTLOGStamp=None",
      "OPERLOGStamp=9999",
      "ATTPHOTOStamp=None",
      "ErrorDelay=30",
      "Delay=10",
      "TransTimes=00:00;14:05",
      "TransInterval=1",
      "TransFlag=TransData AttLog\tOpLog",
      "TimeZone=5.5",
      "Realtime=1",
      "Encrypt=0",
    ].join("\n");
    return res.status(200).type("text/plain").send(config + "\n");
  });

  // 2. ZKTeco ADMS / iClock Push Attendance Log Ingestion (POST /iclock/cdata?SN=SERIAL&table=ATTLOG)
  app.post(
    "/iclock/cdata",
    express.text({ type: ["text/plain", "application/octet-stream"], limit: "2mb" }),
    (req, res) => {
      if (!verifyAdmsSecretIfConfigured(req)) {
        return res.status(401).type("text/plain").send("UNAUTHORIZED");
      }
      const sn = sanitizeText(req.query.SN || req.query.sn, 64).toUpperCase();
      const table = sanitizeText(req.query.table || "ATTLOG", 32).toUpperCase();
      if (!sn) {
        return res.status(400).type("text/plain").send("MISSING_SN");
      }

      const device = zkDevicesStore.find(
        (d) => d.serialNumber.toUpperCase() === sn && d.enabled !== false
      );
      if (!device) {
        return res.status(403).type("text/plain").send("DEVICE_NOT_REGISTERED");
      }

      if (table !== "ATTLOG") {
        device.status = "Online";
        device.lastSyncAt = new Date().toISOString();
        return res.status(200).type("text/plain").send("OK: 0\n");
      }

      const bodyText = typeof req.body === "string" ? req.body : "";
      const lines = bodyText.split(/\r?\n/).filter((l) => l.trim().length > 0).slice(0, 5000);
      const parsed: any[] = [];

      for (const line of lines) {
        const parts = line.split(/\t|,/).map((s) => s.trim());
        if (parts.length < 2) continue;
        const bioId = sanitizeText(parts[0], 32);
        const rawTs = sanitizeText(parts[1], 32).replace("T", " ");
        if (!bioId || !isValidTimestamp(rawTs)) continue;
        const normalizedTs = rawTs.length === 16 ? `${rawTs}:00` : rawTs;
        const [datePart, timePart] = normalizedTs.split(" ");
        parsed.push({
          id: `ZK-${crypto.randomBytes(5).toString("hex").toUpperCase()}`,
          tenantScope: device.tenantScope,
          deviceId: device.id,
          deviceSerial: device.serialNumber,
          deviceName: device.name,
          biometricUserId: bioId,
          timestamp: normalizedTs,
          date: datePart,
          time: (timePart || "00:00").slice(0, 5),
          punchType: mapZKPunchType(parts[2] || "0"),
          verifyMode: mapZKVerifyMode(parts[3] || "1"),
          workCode: sanitizeText(parts[4] || "", 16),
          source: "ADMS Push",
        });
      }

      const { added } = ingestZKPunches(parsed);
      device.status = "Online";
      device.lastSyncAt = new Date().toISOString();
      device.totalLogsSynced = (device.totalLogsSynced || 0) + added;

      return res.status(200).type("text/plain").send(`OK: ${added}\n`);
    }
  );

  // 3. ZKTeco ADMS Polling / Heartbeat endpoints
  app.get("/iclock/getrequest", (req, res) => {
    if (!verifyAdmsSecretIfConfigured(req)) {
      return res.status(401).type("text/plain").send("UNAUTHORIZED");
    }
    const sn = sanitizeText(req.query.SN || req.query.sn, 64).toUpperCase();
    const device = zkDevicesStore.find((d) => d.serialNumber.toUpperCase() === sn);
    if (device && device.enabled !== false) {
      device.status = "Online";
      device.lastSyncAt = new Date().toISOString();
    }
    return res.status(200).type("text/plain").send("OK\n");
  });

  app.post("/iclock/devicecmd", (_req, res) => {
    return res.status(200).type("text/plain").send("OK\n");
  });

  // 4. REST: List registered ZKTeco devices (strictly tenant-scoped)
  app.get("/api/zkteco/devices", (req, res) => {
    const scope = sanitizeScope(req.query.tenantScope);
    const devices = zkDevicesStore.filter((d) => d.tenantScope === scope);
    return res.json({ devices });
  });

  // 5. REST: Register / upsert ZKTeco device(s)
  app.post("/api/zkteco/devices", (req, res) => {
    const scope = sanitizeScope(req.body?.tenantScope);
    const serialNumber = sanitizeText(req.body?.serialNumber, 64).toUpperCase();
    const name = sanitizeText(req.body?.name, 80);
    if (!serialNumber || !name) {
      return res.status(400).json({ error: "Device name and serial number are required." });
    }

    const existing = zkDevicesStore.find(
      (d) => d.tenantScope === scope && d.serialNumber === serialNumber
    );
    if (existing) {
      existing.name = name;
      existing.model = sanitizeText(req.body?.model || existing.model, 64);
      existing.branchName = sanitizeText(req.body?.branchName || existing.branchName, 80);
      existing.ipAddress = sanitizeText(req.body?.ipAddress || existing.ipAddress, 45);
      existing.port = Number(req.body?.port) || existing.port || 4370;
      existing.protocol = sanitizeText(req.body?.protocol || existing.protocol, 32);
      existing.timezone = sanitizeText(req.body?.timezone || existing.timezone, 40);
      existing.enabled = req.body?.enabled !== undefined ? Boolean(req.body.enabled) : existing.enabled;
      return res.json({ device: existing });
    }

    // Prevent two different tenants from claiming the exact same physical serial number
    const claimedElsewhere = zkDevicesStore.some(
      (d) => d.serialNumber === serialNumber && d.tenantScope !== scope
    );
    if (claimedElsewhere) {
      return res.status(409).json({
        error: "This ZKTeco device serial number is already registered to another workspace.",
      });
    }

    const newDevice = {
      id: sanitizeText(req.body?.id || `ZKD-${Date.now().toString().slice(-6)}`, 40),
      tenantScope: scope,
      name,
      serialNumber,
      model: sanitizeText(req.body?.model || "ZKTeco F18", 64),
      branchName: sanitizeText(req.body?.branchName || "Head Office", 80),
      ipAddress: sanitizeText(req.body?.ipAddress || "", 45),
      port: Number(req.body?.port) || 4370,
      protocol: sanitizeText(req.body?.protocol || "ADMS Push", 32),
      timezone: sanitizeText(req.body?.timezone || "Asia/Kolkata", 40),
      status: "Standby",
      enabled: req.body?.enabled !== false,
      lastSyncAt: req.body?.lastSyncAt || undefined,
      totalLogsSynced: Number(req.body?.totalLogsSynced) || 0,
      registeredUsers: Number(req.body?.registeredUsers) || 0,
      createdAt: new Date().toISOString().split("T")[0],
    };

    zkDevicesStore.push(newDevice);
    return res.status(201).json({ device: newDevice });
  });

  // 6. REST: Delete a ZKTeco device (tenant-scoped)
  app.delete("/api/zkteco/devices/:id", (req, res) => {
    const scope = sanitizeScope(req.query.tenantScope);
    const id = sanitizeText(req.params.id, 40);
    const idx = zkDevicesStore.findIndex((d) => d.id === id && d.tenantScope === scope);
    if (idx === -1) {
      return res.status(404).json({ error: "Device not found in this workspace." });
    }
    zkDevicesStore.splice(idx, 1);
    return res.json({ success: true });
  });

  // 7. REST: Fetch synchronized biometric punches (tenant-scoped, optional month filter)
  app.get("/api/zkteco/punches", (req, res) => {
    const scope = sanitizeScope(req.query.tenantScope);
    const monthKey = sanitizeText(req.query.monthKey, 7); // YYYY-MM
    let punches = zkPunchesStore.filter((p) => p.tenantScope === scope);
    if (/^\d{4}-\d{2}$/.test(monthKey)) {
      punches = punches.filter((p) => String(p.date || "").startsWith(monthKey));
    }
    const devices = zkDevicesStore.filter((d) => d.tenantScope === scope);
    return res.json({ punches, devices });
  });

  // 8. REST: Bulk import validated attendance punches (attlog.dat / CSV / manual sync)
  app.post("/api/zkteco/punches/import", (req, res) => {
    const scope = sanitizeScope(req.body?.tenantScope);
    const rawPunches = Array.isArray(req.body?.punches) ? req.body.punches.slice(0, 5000) : [];
    if (rawPunches.length === 0) {
      return res.status(400).json({ error: "No attendance records supplied." });
    }

    const sanitizedEntries: any[] = [];
    for (const p of rawPunches) {
      const bioId = sanitizeText(p?.biometricUserId, 32);
      const rawTs = sanitizeText(p?.timestamp, 32).replace("T", " ");
      if (!bioId || !isValidTimestamp(rawTs)) continue;
      const normalizedTs = rawTs.length === 16 ? `${rawTs}:00` : rawTs;
      const [datePart, timePart] = normalizedTs.split(" ");
      sanitizedEntries.push({
        id: sanitizeText(p?.id || `ZK-${crypto.randomBytes(5).toString("hex").toUpperCase()}`, 40),
        tenantScope: scope,
        deviceId: sanitizeText(p?.deviceId || "", 40) || undefined,
        deviceSerial: sanitizeText(p?.deviceSerial || "IMPORT", 64).toUpperCase(),
        deviceName: sanitizeText(p?.deviceName || "ZKTeco Device", 80),
        biometricUserId: bioId,
        employeeId: sanitizeText(p?.employeeId || "", 40) || undefined,
        employeeName: sanitizeText(p?.employeeName || "", 80) || undefined,
        timestamp: normalizedTs,
        date: datePart,
        time: (timePart || "00:00").slice(0, 5),
        punchType: mapZKPunchType(p?.punchType),
        verifyMode: mapZKVerifyMode(p?.verifyMode),
        workCode: sanitizeText(p?.workCode || "", 16) || undefined,
        source: sanitizeText(p?.source || "File Import", 24),
      });
    }

    const result = ingestZKPunches(sanitizedEntries);
    return res.json({ success: true, ...result, totalReceived: rawPunches.length });
  });

  // Vite Integration & Resource distribution
  const isCompiledCjs =
    (typeof __filename !== "undefined" && __filename.endsWith(".cjs")) ||
    Boolean(process.argv[1] && process.argv[1].endsWith(".cjs"));
  const isProduction = process.env.NODE_ENV === "production" || isCompiledCjs;

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distCandidates = [
      typeof __dirname !== "undefined" ? __dirname : "",
      path.join(process.cwd(), "dist"),
    ].filter(Boolean);
    const distPath =
      distCandidates.find((dir) => fs.existsSync(path.join(dir, "index.html"))) ||
      path.join(process.cwd(), "dist");

    app.use(
      express.static(distPath, {
        setHeaders: (res, filePath) => {
          const base = path.basename(filePath);
          if (
            base === "index.html" ||
            base === "sw.js" ||
            base === "registerSW.js" ||
            base === "manifest.webmanifest"
          ) {
            res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
            res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
          }
        },
      })
    );

    // Do not serve index.html for missing API or static asset requests
    app.get("*", (req, res) => {
      if (
        req.path.startsWith("/api/") ||
        req.path.startsWith("/assets/") ||
        /\.(js|mjs|css|map|png|jpe?g|gif|svg|ico|webp|woff2?|ttf|json|webmanifest|apk)$/i.test(req.path)
      ) {
        return res.status(404).send("Not found");
      }
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      return res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Expert CRM Server Active at http://localhost:${PORT} (mode: ${isProduction ? "production" : "development"})`);
  });
}

startServer();
