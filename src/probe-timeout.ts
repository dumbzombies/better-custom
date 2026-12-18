// model-probe bounds each request to 4 s of silence (PROBE_TIMEOUT_MS). That is
// shorter than a cold handshake to some gateways: adaption.nullroute.lol spent
// 4.2 s in DNS alone, so the first sync after enabling auto-sync failed with
// "Probe timed out after 4s" while the same URL answered 200 in 0.6 s once
// warm. Discovery failed the same way.
//
// model-probe reads MODEL_PROBE_TIMEOUT_MS exactly once, when its module
// evaluates, so this file has to be evaluated before the first import of it —
// index.ts lists it first for that reason. A value the user set still wins.
process.env.MODEL_PROBE_TIMEOUT_MS ??= "15000";
