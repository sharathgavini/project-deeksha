// Read-only synthetic data for the demo. December 25 is the scenario date.
export type Round = {
  when: string;
  title: string;
  interviewer: string;
  notes: string;
  upcoming?: boolean;
};
export type Application = {
  id: string;
  posting: keyof typeof postings;
  source: string;
  stage: string;
  step: string;
  due: string;
  applied: string;
  contact: string;
  cv: string;
  rounds: Round[];
};
export const postings = {
  northstar: {
    role: "Senior Platform Engineer",
    company: "Northstar",
    city: "Bengaluru",
    work: "Hybrid",
    pay: "₹42–50 LPA",
  },
  forma: {
    role: "Staff Backend Engineer",
    company: "Forma Labs",
    city: "Remote",
    work: "India",
    pay: "₹48–56 LPA",
  },
  atlas: {
    role: "Engineering Manager",
    company: "Atlas Works",
    city: "Hyderabad",
    work: "Hybrid",
    pay: "₹52–60 LPA",
  },
  orbit: {
    role: "Senior Software Engineer",
    company: "Orbit Studio",
    city: "Pune",
    work: "Remote",
    pay: "₹38–45 LPA",
  },
  keystone: {
    role: "Senior Platform Engineer",
    company: "Keystone",
    city: "Bengaluru",
    work: "Hybrid",
    pay: "₹40–48 LPA",
  },
};
export const featured: Application & { time: string } = {
  id: "northstar-referral",
  posting: "northstar",
  source: "Referral",
  stage: "Interviewing",
  step: "System design",
  due: "Today · 14:30",
  applied: "12 Dec",
  contact: "Mira Shah",
  cv: "Platform v3",
  rounds: [
    {
      when: "25 Dec · 14:30 IST · 60 min",
      title: "System design",
      interviewer: "Rohan Das",
      notes: "Prepare a design for a queue that handles duplicate requests.",
      upcoming: true,
    },
    {
      when: "19 Dec · 11:00 IST · 45 min",
      title: "Technical screening",
      interviewer: "Sam Roy",
      notes: "Passed. Clarify retry limits before discussing failure cases.",
    },
    {
      when: "15 Dec · 10:00 IST · 20 min",
      title: "Recruiter call",
      interviewer: "Mira Shah",
      notes: "Passed. Confirmed role scope and availability.",
    },
  ],
  time: "14:30",
};
export const applications: Application[] = [
  featured,
  {
    id: "forma-direct",
    posting: "forma",
    source: "Direct",
    stage: "Assessment",
    step: "Submit exercise",
    due: "26 Dec",
    applied: "14 Dec",
    contact: "Ravi Sen",
    cv: "Backend v4",
    rounds: [
      {
        when: "20 Dec · 11:00 IST · 30 min",
        title: "Recruiter call",
        interviewer: "Ravi Sen",
        notes: "Passed. Take-home received.",
      },
    ],
  },
  {
    id: "atlas-referral",
    posting: "atlas",
    source: "Referral",
    stage: "Offer",
    step: "Review offer",
    due: "28 Dec",
    applied: "03 Dec",
    contact: "Neha Rao",
    cv: "Lead v2",
    rounds: [
      {
        when: "22 Dec · 15:00 IST · 45 min",
        title: "Leadership discussion",
        interviewer: "Neha Rao",
        notes: "Passed. Written offer received.",
      },
    ],
  },
  {
    id: "orbit-direct",
    posting: "orbit",
    source: "Direct",
    stage: "Screening",
    step: "Recruiter call",
    due: "29 Dec · 11:00",
    applied: "18 Dec",
    contact: "Dev Bose",
    cv: "Backend v4",
    rounds: [
      {
        when: "29 Dec · 11:00 IST · 30 min",
        title: "Recruiter call",
        interviewer: "Dev Bose",
        notes: "Prepare a short project overview.",
        upcoming: true,
      },
    ],
  },
  {
    id: "keystone-direct",
    posting: "keystone",
    source: "Direct",
    stage: "Applied",
    step: "Follow up",
    due: "30 Dec",
    applied: "22 Dec",
    contact: "Hiring team",
    cv: "Platform v3",
    rounds: [],
  },
  {
    id: "northstar-direct",
    posting: "northstar",
    source: "Direct",
    stage: "Withdrawn",
    step: "Closed",
    due: "08 Oct",
    applied: "22 Sep",
    contact: "Ira Paul",
    cv: "Platform v1",
    rounds: [
      {
        when: "06 Oct · 16:00 IST · 45 min",
        title: "Portfolio review",
        interviewer: "Ira Paul",
        notes: "Withdrew after discussing the original location requirement.",
      },
    ],
  },
];
