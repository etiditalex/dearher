import book from "./book.json" with { type: "json" };
import { months } from "./planner.mjs";

export const SAMPLE_MEMBER = {
  id: "sample",
  name: "Amina Wanjiku",
  email: "",
  plan: "premium",
  joined: 1,
  expires: Number.MAX_SAFE_INTEGER,
  googleLinked: false,
};

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTH_PLAN = [
  {
    theme: "New beginnings",
    priorities:
      "1. Open the emergency fund with KSh 10,000.\n2. Restart morning prayer and a 20-minute walk.\n3. Draft the first outline of my tailoring studio.",
    money: "Save KSh 10,000. Move it on payday before any spending.",
    wellness: "Walk after work four days a week and drink water before tea.",
    prayer: "Lord, steady my beginning. I do not need the whole year figured out.",
    weeks: [
      "Open a separate savings account and set the first KSh 10,000 aside.",
      "Write the studio offer: alterations, custom dresses, and bridal consults.",
      "Book a clinic check-up and start the walking habit.",
      "Tell Mum and Njeri the three priorities so they can pray with me.",
      "Review January spending and close the month with a gratitude list.",
    ],
    well: "The savings account is open and the first deposit landed. Morning prayer felt possible again.",
    challenge:
      "I postponed the clinic visit twice. I learned that a booked date is kinder than a vague intention.",
    grateful: "Mum’s morning calls, a quiet Sunday, and the courage to begin small.",
    carry: "Keep the payday transfer automatic and protect the walking days.",
    remember:
      "1 Jan · New Year prayer at home\n15 Jan · Payday savings transfer\n22 Jan · Clinic check-up\n31 Jan · January review with Njeri",
    events: {
      1: "New Year prayer and a slow breakfast with Mum.",
      4: "Open the savings account after work.",
      8: "Draft studio services and prices.",
      15: "Payday. Transfer KSh 10,000 first.",
      22: "Clinic check-up at 9:00.",
      31: "January review and letter notes.",
    },
  },
  {
    theme: "Self-love",
    priorities:
      "1. Keep one evening a week only for rest.\n2. Save another KSh 10,000.\n3. Practise saying no without a long apology.",
    money: "Save KSh 10,000. Pause impulse fabric buys until the studio budget is written.",
    wellness: "Sleep by 10:30 on weeknights and keep Saturday morning unscheduled.",
    prayer: "I am worthy of kindness, including my own.",
    weeks: [
      "Block Thursday evenings as rest: no client calls after 7.",
      "Write a kind no for unpaid rush jobs.",
      "Buy groceries for simple home meals instead of late takeaway.",
      "Take myself to the salon and leave the phone in my bag.",
      "Review February rest days and keep the ones that restored me.",
    ],
    well: "Thursday rest became real. I finished two dresses without working through the night.",
    challenge:
      "A relative asked for free work. I said not this month, and the guilt passed by evening.",
    grateful: "A quiet bath, Psalm 139, and friends who did not punish my boundary.",
    carry: "Rest is part of the plan, not a reward after collapse.",
    remember:
      "6 Feb · Rest evening starts\n14 Feb · Dinner with Njeri\n15 Feb · Payday savings\n27 Feb · Salon afternoon",
    events: {
      6: "First protected rest evening. Phone on silent.",
      14: "Dinner with Njeri. No work talk.",
      15: "Payday transfer and a simple home meal.",
      20: "Practise a kind no to unpaid rush work.",
      27: "Salon afternoon. Leave the phone away.",
    },
  },
  {
    theme: "Courage",
    priorities:
      "1. Send the studio introduction to five past clients.\n2. Save KSh 10,000.\n3. Speak in the church women’s meeting.",
    money: "Save KSh 10,000. Price alterations from the new rate card.",
    wellness: "Walk even on nervous days. Stretch before bed.",
    prayer: "Fear may walk with me. It does not get to lead.",
    weeks: [
      "Send five studio notes with photos of finished work.",
      "Follow up once, kindly, without chasing.",
      "Prepare a two-minute testimony for the women’s meeting.",
      "Host a Saturday fitting for the first paid bridal consult.",
      "Write what courage looked like when my voice shook.",
    ],
    well: "Three clients replied. I spoke at church even though my hands were cold.",
    challenge:
      "One message went unanswered. I learned silence is not a verdict on my worth.",
    grateful: "Njeri sitting in the second row, and the first paid consult.",
    carry: "Send the work before I feel fully ready.",
    remember:
      "3 Mar · Client notes go out\n8 Mar · Women’s meeting\n15 Mar · Payday\n20 Mar · Bridal consult",
    events: {
      3: "Send studio notes to five past clients.",
      8: "Speak at the women’s meeting.",
      15: "Payday savings and rate-card review.",
      20: "First paid bridal consultation.",
      28: "Courage review: what I postponed and then did.",
    },
  },
  {
    theme: "Growth",
    priorities:
      "1. Finish the pattern-drafting short course.\n2. Save KSh 10,000.\n3. Read one chapter on small-business records each week.",
    money: "Save KSh 10,000. Pay the course fee from the skills envelope.",
    wellness: "Keep a water bottle on the cutting table. Walk after class.",
    prayer: "I honour my own pace. Comparison will not set my calendar.",
    weeks: [
      "Enrol and attend the first pattern-drafting class.",
      "Set up a simple income and expense book.",
      "Practise one new sleeve pattern on scrap fabric.",
      "Ask the tutor for feedback on the bodice draft.",
      "File April receipts and note one skill that grew.",
    ],
    well: "I finished the first module and kept cleaner records than last year.",
    challenge:
      "The first sleeve was uneven. I unpicked it instead of hiding the mistake.",
    grateful: "A patient tutor, scrap fabric, and evenings that still ended in prayer.",
    carry: "Learning belongs in the calendar, not only in leftover time.",
    remember:
      "7 Apr · Course starts\n15 Apr · Payday and course fee\n21 Apr · Records evening\n30 Apr · Module review",
    events: {
      7: "First pattern-drafting class.",
      15: "Payday. Pay course fee from skills envelope.",
      21: "Income and expense book evening.",
      24: "Sleeve practice on scrap fabric.",
      30: "April growth review.",
    },
  },
  {
    theme: "Abundance",
    priorities:
      "1. Reach KSh 50,000 in the emergency fund.\n2. Take two paid custom orders.\n3. Tithe and give with a glad heart.",
    money: "Save KSh 10,000. Emergency fund target this month: KSh 50,000.",
    wellness: "Cook beans and greens twice a week. Keep Sunday lunch unhurried.",
    prayer: "Bless the work of my hands and keep my heart free from envy.",
    weeks: [
      "Confirm two custom orders and take deposits.",
      "Buy fabric only after deposits clear.",
      "Set aside tithe and the May savings transfer.",
      "Deliver the first order and ask for a kind review.",
      "Count the emergency fund and thank God for enough.",
    ],
    well: "The fund reached KSh 50,000. Both orders were paid on time.",
    challenge:
      "Fabric prices rose. I adjusted the quote instead of absorbing the loss in silence.",
    grateful: "Faithful clients, Mum’s garden greens, and enough.",
    carry: "Abundance includes fair prices and honest books.",
    remember:
      "1 May · Labour Day rest\n10 May · Order deposits due\n15 May · Payday\n29 May · Fund check",
    events: {
      1: "Rest at home. No studio appointments.",
      10: "Collect deposits for two custom orders.",
      15: "Payday, tithe, and savings transfer.",
      22: "Deliver the first custom order.",
      29: "Emergency fund check: KSh 50,000.",
    },
  },
  {
    theme: "Rest",
    priorities:
      "1. Keep Friday evening and Sunday afternoon free.\n2. Save KSh 10,000.\n3. Take the Naivasha day trip I kept postponing.",
    money: "Save KSh 10,000. Set KSh 4,000 aside for the Naivasha day.",
    wellness: "Protect sleep. No studio work after 6 on Fridays.",
    prayer: "I do not have to earn my rest. Peace is a worthy priority.",
    weeks: [
      "Put Friday rest on the family calendar so nobody books me.",
      "Finish current orders before adding new ones.",
      "Plan the Naivasha day with Njeri: leave early, return before dark.",
      "Take the trip and leave the sketchbook closed for one afternoon.",
      "Notice what rest restored and keep one practice into July.",
    ],
    well: "Naivasha happened. I came home quieter and kinder.",
    challenge:
      "A client asked for Friday evening fitting. I offered Saturday morning instead.",
    grateful: "Lake air, Njeri’s laughter, and a Sunday nap.",
    carry: "Rest needs a date, not a leftover hour.",
    remember:
      "1 Jun · Madaraka Day rest\n11 Jun · Naivasha day\n15 Jun · Payday\n25 Jun · Friday rest kept",
    events: {
      1: "Madaraka Day. Rest and visit Mum.",
      11: "Naivasha day trip with Njeri.",
      15: "Payday savings transfer.",
      18: "Friday rest. No fittings after 6.",
      27: "Sunday afternoon free of studio work.",
    },
  },
  {
    theme: "Discipline",
    priorities:
      "1. Keep the walking habit for 20 days.\n2. Save KSh 10,000.\n3. Close the books every Sunday evening.",
    money: "Save KSh 10,000. Reconcile cash and M-Pesa every Sunday.",
    wellness: "Walk 20 minutes after supper. Prepare Monday clothes on Sunday.",
    prayer: "Help me keep small promises, especially the quiet ones.",
    weeks: [
      "Lay out walking shoes each evening.",
      "Sunday books: income, expenses, savings, giving.",
      "Batch client messages to two windows a day.",
      "Finish the second course module without skipping class.",
      "Count walking days and celebrate consistency, not perfection.",
    ],
    well: "I walked 22 days and closed the books every Sunday.",
    challenge:
      "Travel to Kisumu broke the streak. I started again the next evening without drama.",
    grateful: "Grandmother’s blessing, a tidy ledger, and shoes by the door.",
    carry: "Discipline is returning, not never missing.",
    remember:
      "4 Jul · Travel to Kisumu\n15 Jul · Payday\n18 Jul · Course module due\n31 Jul · Habit review",
    events: {
      4: "Travel to Kisumu to see grandmother.",
      8: "Return. Restart the evening walk.",
      15: "Payday savings and Sunday books.",
      18: "Submit pattern-drafting module.",
      31: "July discipline review.",
    },
  },
  {
    theme: "Confidence",
    priorities:
      "1. Raise studio prices to the new rate card.\n2. Save KSh 10,000.\n3. Share the studio story at the church bazaar.",
    money: "Save KSh 10,000. Apply the new prices to every new quote.",
    wellness: "Stand tall in fittings. Stretch shoulders after long cutting days.",
    prayer: "I will not shrink to make other people comfortable.",
    weeks: [
      "Update the rate card and tell returning clients kindly.",
      "Prepare three pieces for the church bazaar.",
      "Practise a one-minute introduction of the studio.",
      "Host the bazaar table and take orders without discounting from fear.",
      "Write where I used my voice and where I still whispered.",
    ],
    well: "The new prices held. I spoke about the work without apologising for it.",
    challenge:
      "One client left. I grieved it and kept the rate card anyway.",
    grateful: "Women who paid the fair price, and a bazaar table full of colour.",
    carry: "Confidence is a practised sentence, not a mood.",
    remember:
      "7 Aug · New rate card starts\n14 Aug · Church bazaar\n15 Aug · Payday\n28 Aug · Voice review",
    events: {
      7: "New studio rate card begins.",
      14: "Church bazaar. Share the studio story.",
      15: "Payday savings transfer.",
      21: "Follow up bazaar orders.",
      28: "August confidence review.",
    },
  },
  {
    theme: "Faith",
    priorities:
      "1. Keep morning prayer even in a busy wedding season.\n2. Save KSh 10,000.\n3. Finish two bridal timelines without panic.",
    money: "Save KSh 10,000. Keep bridal deposits separate from household money.",
    wellness: "Pray before opening messages. Walk after the last fitting.",
    prayer: "When the path is unclear, I can trust God and still take the next step.",
    weeks: [
      "Write both bridal timelines and share them with the clients.",
      "Keep a 10-minute morning prayer before the phone.",
      "First fittings: listen more than I speak.",
      "Second fittings: check hems, grace, and rest.",
      "Thank God for the work and release what I cannot control.",
    ],
    well: "Both brides felt cared for. Prayer stayed at the start of the day.",
    challenge:
      "A delayed fabric delivery shook me. I told the truth early and we adjusted the date.",
    grateful: "Honest clients, Mum’s help with beads, and morning quiet.",
    carry: "Faith includes telling the truth before a problem grows.",
    remember:
      "4 Sep · Bridal timelines sent\n15 Sep · Payday\n18 Sep · First fittings\n25 Sep · Second fittings",
    events: {
      4: "Send both bridal timelines.",
      11: "Morning prayer before messages.",
      15: "Payday. Keep deposits in the bridal envelope.",
      18: "First bridal fittings.",
      25: "Second fittings and hem check.",
    },
  },
  {
    theme: "Purpose",
    priorities:
      "1. Decline one draining committee role.\n2. Save KSh 10,000.\n3. Write the 2028 studio intention.",
    money: "Save KSh 10,000. Emergency fund target: KSh 100,000.",
    wellness: "Leave one Saturday free after wedding deliveries.",
    prayer: "I choose work that matches the woman I am becoming.",
    weeks: [
      "Write the resignation note for the committee role.",
      "Deliver remaining wedding pieces and rest the following day.",
      "Count the emergency fund and list what purpose felt like this year.",
      "Draft a one-page 2028 studio intention.",
      "Share the intention with Mum and pray over it.",
    ],
    well: "I stepped down kindly. The emergency fund crossed KSh 100,000.",
    challenge:
      "I felt selfish for leaving. Then I had energy for the work I actually chose.",
    grateful: "A clear no, a full savings book, and Saturday quiet.",
    carry: "Purpose needs refusals as much as yeses.",
    remember:
      "2 Oct · Committee note\n10 Oct · Wedding deliveries\n15 Oct · Payday\n30 Oct · 2028 draft",
    events: {
      2: "Send the committee resignation note.",
      10: "Wedding deliveries.",
      11: "Rest day after deliveries.",
      15: "Payday and emergency fund count.",
      30: "Draft the 2028 studio intention.",
    },
  },
  {
    theme: "Gratitude",
    priorities:
      "1. Thank five people who carried me this year.\n2. Save KSh 10,000.\n3. Host a simple gratitude supper.",
    money: "Save KSh 10,000. Buy supper ingredients from the joy envelope.",
    wellness: "Cook slowly. Walk with Mum one evening.",
    prayer: "I notice the good, including the progress nobody else saw.",
    weeks: [
      "Write thank-you notes to Mum, Njeri, the tutor, pastor, and grandmother.",
      "Deliver or send the notes.",
      "Plan a small supper: enough food, no performance.",
      "Host the supper and let people speak one gratitude each.",
      "Write the unseen wins from this year.",
    ],
    well: "The notes were received with tears. The supper felt like church at home.",
    challenge:
      "I almost cancelled to finish a hem. I kept the supper and finished the hem on Monday.",
    grateful: "Hands that helped, prayers that held, and a table with room.",
    carry: "Gratitude is a practice I can schedule.",
    remember:
      "6 Nov · Thank-you notes\n15 Nov · Payday\n20 Nov · Gratitude supper\n28 Nov · Unseen wins",
    events: {
      6: "Write thank-you notes.",
      13: "Send the notes.",
      15: "Payday savings transfer.",
      20: "Gratitude supper at home.",
      28: "Write unseen wins from 2027.",
    },
  },
  {
    theme: "Celebration",
    priorities:
      "1. Celebrate three wins without waiting for a perfect year.\n2. Finish the savings year at KSh 120,000.\n3. Write the letter to 2028.",
    money: "Save the final KSh 10,000. Year target: KSh 120,000.",
    wellness: "Keep walking through the holidays. Rest between family visits.",
    prayer: "I celebrate the journey and welcome what is next with grace.",
    weeks: [
      "Name three wins: savings, studio courage, and kept rest.",
      "Close December books and confirm the KSh 120,000 fund.",
      "Visit family without taking the whole studio with me.",
      "Write the year review and the letter to 2028.",
      "Pray over the next year and sleep.",
    ],
    well: "The fund reached KSh 120,000. I celebrated without waiting to feel finished.",
    challenge:
      "Holiday requests piled up. I took two orders and released the rest.",
    grateful: "A kept year, a softer heart, and people who stayed.",
    carry: "Celebration is part of stewardship.",
    remember:
      "12 Dec · Jamhuri Day rest\n15 Dec · Final savings transfer\n25 Dec · Christmas with family\n31 Dec · Year review and prayer",
    events: {
      12: "Jamhuri Day. Rest with family.",
      15: "Final payday transfer. Confirm KSh 120,000.",
      20: "Write the year review.",
      25: "Christmas with family. Studio closed.",
      31: "Letter to 2028 and evening prayer.",
    },
  },
];

const WEEKDAY_PLAN = [
  "Plan the week after morning prayer. Walk 20 minutes.",
  "Studio block: cutting and fittings. Close books at 6.",
  "Money check and client messages in two windows.",
  "Class or skill practice, then a short walk.",
  "Finish the week’s main action. Rest in the evening.",
  "Family, joy list, and one unhurried meal.",
  "Church, prayer, and Sunday books.",
];

const MOODS = ["Calm", "Joyful", "Okay", "Calm", "Tired", "Joyful", "Calm"];

function weekdayIndex(month, day) {
  return (new Date(2027, month, day).getDay() + 6) % 7;
}

function suffix(month, day) {
  return String(month + 1).padStart(2, "0") + String(day).padStart(2, "0");
}

export function sampleYear() {
  const data = {
    "1-0": "Amina Wanjiku",
    "1-1": "Mum, with love",
    "1-2":
      "Write the year honestly. Begin small, keep your word to yourself, and let grace cover the days that do not go to plan.",
    "2-0":
      "I want to remember that I can begin again without becoming someone else first.",
    "2-1":
      "I give myself permission to rest, to charge a fair price, and to disappoint people without abandoning myself.",
    "2-2":
      "I will keep my promises to God, to my body, and to the work of my hands.",
    "3-0":
      "Dear future me, I hope December finds you steadier than January did. I am writing this so you can see the woman who chose one small step.",
    "3-1":
      "I hope you have learned that rest is holy, that money needs a direction, and that your voice can shake and still be true.",
    "3-2": "With love, Amina in January.",
    "4-0": "Calm, rooted, and glad to be alive.",
    "4-1":
      "A small tailoring studio with honest prices, a finished emergency fund, and a home that feels like peace.",
    "4-2":
      "A day by Lake Naivasha, a visit to grandmother in Kisumu, and Sunday lunches that are not rushed.",
    "5-0": "Steadiness",
    "5-1":
      "1. Build a KSh 120,000 emergency fund.\n2. Grow the studio with courage and fair prices.\n3. Care for my body, faith, and people.",
    "5-2":
      "Late-night panic work, unpaid rush jobs, and comparing my season with another woman’s.",
    "6-0":
      "Lord, order my year. Teach me to work with clean hands, rest without guilt, and love my people well.",
    "6-1":
      "Mum’s prayers, a roof, daily bread, Njeri’s friendship, and the gift of work.",
    "6-2": "Write the vision and make it plain. Habakkuk 2:2.",
    "7-0": "KSh 120,000 by December. KSh 10,000 on every payday.",
    "7-1":
      "Stop mixing bridal deposits with household money. Pause impulse fabric buys.",
    "7-2":
      "Open a separate savings account, transfer on payday, and review the books every Sunday.",
    "8-0":
      "Pattern drafting, clean records, and a calm client conversation.",
    "8-1":
      "Launch the studio offer and finish the short course by August.",
    "8-2":
      "Past clients, my tutor, the church bazaar, and Njeri for honest feedback.",
    "9-0": "Walk 20 minutes after work and drink water before tea.",
    "9-1": "Sleep by 10:30 on weeknights. Cook simple home meals.",
    "9-2":
      "January clinic check-up, dental visit in April, and Mum’s support when I am tired.",
    "10-0": "Mum, grandmother, Njeri, and the women from church.",
    "10-1":
      "No unpaid rush work. No client calls after 7 on rest evenings.",
    "10-2":
      "Sunday lunch with Mum, a monthly dinner with Njeri, and a Kisumu visit in July.",
    "11-0": "Naivasha, Kisumu, and a quiet morning by the coast if the year allows.",
    "11-1":
      "Host a gratitude supper, learn one new sleeve pattern, and speak at the women’s meeting.",
    "11-2":
      "Lake air, a new hymn, mango season, and a dress I made with my own hands.",
    "64-0":
      "The emergency fund reached KSh 120,000. I spoke at church. I kept rest on the calendar. I visited grandmother.",
    "64-1":
      "Begin before I feel ready. Tell the truth early. Return to a habit without drama.",
    "64-2":
      "I am steadier. I charge fairly. I rest without writing a defence. I pray before I open messages.",
    "65-0":
      "Panic work, mixed money, and the habit of saying yes when my body has already said no.",
    "65-1":
      "Payday savings, Sunday books, morning prayer, walking shoes by the door, and honest prices.",
    "65-2":
      "Dear 2028 me, keep the fund, keep the rest days, and keep writing the vision. You are still becoming.",
    "66-0":
      "Studio name ideas: Amina Atelier, Grace & Thread.\nAsk tutor about advanced bodice fitting.\nCoast morning: pray, walk, write.\nRemember: enough is a holy word.",
    "67-0":
      "You do not need to become someone else to grow. Walk into 2028 with steadiness, gratitude, and an open Bible.",
    habitName: "Evening walk and a gratitude line",
    lastRead: "0",
  };

  for (let month = 0; month < 12; month++) {
    const start = months[month];
    const plan = MONTH_PLAN[month];
    const days = new Date(2027, month + 1, 0).getDate();
    data[start + "-" + (book[start].length - 3)] = plan.remember;
    data[start + 1 + "-0"] = plan.priorities;
    data[start + 1 + "-1"] = plan.money;
    data[start + 1 + "-2"] = plan.wellness;
    data[start + 1 + "-3"] = plan.prayer;
    plan.weeks.forEach((week, i) => {
      data[start + 2 + "-" + i] = week;
      data[start + 2 + "-" + i + "done"] = true;
    });
    data[start + 3 + "-0"] = plan.well;
    data[start + 3 + "-1"] = plan.challenge;
    data[start + 3 + "-2"] = plan.grateful;
    data[start + 3 + "-3"] = plan.carry;
    data["card" + (month + 1)] = CARD_NOTES[month];
    for (let day = 1; day <= days; day++) {
      const week = weekdayIndex(month, day);
      data[start + "date" + day] =
        plan.events[day] || WEEKDAY_PLAN[week];
      const key = suffix(month, day);
      data["mood" + key] = plan.events[day] ? "Joyful" : MOODS[week];
      data["habit" + key] = week === 6 && day % 14 === 0 ? "" : "yes";
    }
  }

  return data;
}

const CARD_NOTES = [
  "I am ready to begin with one savings transfer, one walk, and one honest prayer.",
  "I will show myself love by keeping Thursday evening free and speaking kindly to my tired body.",
  "The brave step is sending the studio notes before I feel fully ready.",
  "I am learning that my pace is allowed to be slower than my fear wants.",
  "This month I will nurture the emergency fund and two paid orders.",
  "I can release Friday fittings and the need to earn my rest.",
  "I will practise the evening walk and Sunday books, even after travel.",
  "I will use my voice on the new rate card and at the church bazaar.",
  "I entrust the bridal season, the delayed fabric, and my reputation to God.",
  "The committee role no longer deserves my best hours. The studio and my people do.",
  "I am grateful for Mum, Njeri, grandmother, a kept fund, and morning prayer.",
  "I am proud of a steadier year: saved money, fair prices, kept rest, and a softer heart.",
];

export function sampleNoted() {
  return Object.fromEntries(
    MONTHS.map((_, i) => [i + 1, Boolean(CARD_NOTES[i])]),
  );
}
