export const topics = {
  plan: "Plan my day",
  week: "Review my week",
  intentions: "Set my monthly intentions",
  prayer: "Make time for prayer",
  gratitude: "Write a gratitude note",
  reflect: "Reflect on my progress",
  card: "Read my Monthly Card",
};
export const emailWindow = 30 * 86400000;
export function googleEvent(topic, time, zone) {
  const stamp = (ms) =>
    new Date(ms).toISOString().replace(/[-:]/g, "").replace(".000Z", "Z");
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: "Dear Her • " + topics[topic],
    dates: stamp(time) + "/" + stamp(time + 15 * 60000),
    stz: zone,
    etz: zone,
    details:
      topic === "card"
        ? "https://dearher.africa/cards?month=" +
          new Intl.DateTimeFormat("en-US", {
            month: "numeric",
            timeZone: zone,
          }).format(time)
        : "https://dearher.africa/",
  });
  return "https://calendar.google.com/calendar/r/eventedit?" + query;
}
