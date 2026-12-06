export type PlatformRole = "student" | "merchant" | "traveler" | "reviewer";

export type StudentSection =
  | "overview"
  | "rides"
  | "meals"
  | "feed"
  | "messages"
  | "profile";

export type PlatformOrder = {
  id: string;
  type: "ride" | "meal" | "travel";
  title: string;
  subtitle: string;
  status: "Open" | "Pending confirmation" | "Confirmed" | "Completed" | "Cancelled";
  updatedAt: string;
  relatedId?: string;
  requestedPassengers?: number;
  demo: true;
};

export type RideRoom = {
  id: string;
  title: string;
  origin: string;
  destination: string;
  departureDate: string;
  departure: string;
  mode: "Live" | "Scheduled";
  host: string;
  university: string;
  seats: number;
  capacity: number;
  smallBags: number;
  largeBags: number;
  routeScore: number;
  timeDifference: number;
  status: "Recruiting" | "Confirmed" | "In progress" | "Completed";
  demo: true;
};

export type CampusPost = {
  id: string;
  category: "Campus life" | "Ride buddy" | "Meal buddy" | "Second-hand" | "Skills" | "Events";
  audience: "students" | "travelers";
  title: string;
  body: string;
  author: string;
  school: string;
  time: string;
  replies: number;
  price?: string;
  status?: "Available" | "Reserved" | "Sold";
  demo: true;
};

export type ChatMessage = {
  id: string;
  sender: "you" | "other";
  text: string;
  time: string;
};

export type ChatThread = {
  id: string;
  title: string;
  context: string;
  category: "Ride" | "Meal" | "Marketplace" | "Travel";
  roles: PlatformRole[];
  unread: number;
  updatedAt: string;
  messages: ChatMessage[];
  demo: true;
};

export type MerchantDeal = {
  id: string;
  title: string;
  description: string;
  price: string;
  joined: number;
  minimum: number;
  status: "Draft" | "Recruiting" | "Ready for merchant confirmation" | "Completed";
  demo: true;
};

export type TravelListing = {
  id: string;
  title: string;
  route: string;
  when: string;
  people: number;
  category: "Airport transfer" | "Activity buddy" | "Local discovery";
  demo: true;
};

export type MerchantProfile = {
  storeName: string;
  pickupLocation: string;
  operatingHours: string;
  contact: string;
  description: string;
};

export type PlatformState = {
  rides: RideRoom[];
  orders: PlatformOrder[];
  posts: CampusPost[];
  chats: ChatThread[];
  deals: MerchantDeal[];
  travelListings: TravelListing[];
  savedPostIds: string[];
  joinedRideIds: string[];
  merchantProfile: MerchantProfile;
};

export function createInitialPlatformState(): PlatformState {
  return {
    rides: [
      {
        id: "ride-apu-01",
        title: "APU → Bukit Jalil LRT",
        origin: "APU Block C",
        destination: "Bukit Jalil LRT",
        departureDate: "2026-12-06",
        departure: "10:30",
        mode: "Scheduled",
        host: "Aisha R.",
        university: "APU",
        seats: 2,
        capacity: 4,
        smallBags: 2,
        largeBags: 1,
        routeScore: 100,
        timeDifference: 5,
        status: "Recruiting",
        demo: true,
      },
      {
        id: "ride-apu-02",
        title: "APU → Pavilion Bukit Jalil",
        origin: "APU Main Entrance",
        destination: "Pavilion Bukit Jalil",
        departureDate: "2026-12-06",
        departure: "10:35",
        mode: "Live",
        host: "Daniel T.",
        university: "APU",
        seats: 1,
        capacity: 3,
        smallBags: 2,
        largeBags: 0,
        routeScore: 82,
        timeDifference: 2,
        status: "Recruiting",
        demo: true,
      },
      {
        id: "ride-apu-03",
        title: "APU → Sri Petaling",
        origin: "APU Block A",
        destination: "Sri Petaling LRT",
        departureDate: "2026-12-06",
        departure: "10:40",
        mode: "Scheduled",
        host: "Mei L.",
        university: "APU",
        seats: 3,
        capacity: 4,
        smallBags: 3,
        largeBags: 1,
        routeScore: 74,
        timeDifference: 8,
        status: "Recruiting",
        demo: true,
      },
      {
        id: "ride-apu-04",
        title: "APU → Bukit Jalil LRT",
        origin: "APU Block C",
        destination: "Bukit Jalil LRT",
        departureDate: "2026-12-06",
        departure: "11:00",
        mode: "Scheduled",
        host: "Arjun K.",
        university: "APU",
        seats: 0,
        capacity: 4,
        smallBags: 1,
        largeBags: 0,
        routeScore: 100,
        timeDifference: 30,
        status: "Recruiting",
        demo: true,
      },
    ],
    orders: [
      {
        id: "order-ride-204",
        type: "ride",
        title: "APU → Bukit Jalil LRT",
        subtitle: "Today · 10:30 · 1 passenger",
        status: "Pending confirmation",
        updatedAt: "2 min ago",
        demo: true,
      },
      {
        id: "order-meal-118",
        type: "meal",
        title: "Campus lunch group",
        subtitle: "Nasi Lemak · 2 portions",
        status: "Confirmed",
        updatedAt: "Yesterday",
        demo: true,
      },
    ],
    posts: [
      {
        id: "post-1",
        category: "Ride buddy",
        audience: "students",
        title: "Heading to the LRT after the 10:30 workshop",
        body: "Looking for one or two people going to Bukit Jalil LRT. Step-free pickup at Block C entrance.",
        author: "Aisha R.",
        school: "APU · Verified demo profile",
        time: "8 min ago",
        replies: 3,
        demo: true,
      },
      {
        id: "post-2",
        category: "Second-hand",
        audience: "students",
        title: "Desk lamp in good condition",
        body: "Moving out this week. Works well; collection near the campus main entrance.",
        author: "Haziq M.",
        school: "APU · Demo profile",
        time: "24 min ago",
        replies: 2,
        price: "RM 18",
        status: "Available",
        demo: true,
      },
      {
        id: "post-3",
        category: "Events",
        audience: "students",
        title: "Student design circle — open seats",
        body: "Casual peer session at the library lounge. Bring a project or just come meet people.",
        author: "Jia W.",
        school: "APU · Demo profile",
        time: "1 hr ago",
        replies: 6,
        demo: true,
      },
      {
        id: "post-4",
        category: "Skills",
        audience: "students",
        title: "Can help review your portfolio",
        body: "UX student offering a short peer review. Share a public link in a message, not personal login details.",
        author: "Sara N.",
        school: "APU · Demo profile",
        time: "2 hrs ago",
        replies: 4,
        demo: true,
      },
      {
        id: "travel-post-1",
        category: "Events",
        audience: "travelers",
        title: "A first afternoon around Bukit Bintang",
        body: "A public starter guide for transit landmarks and food streets. Check today's operating hours and step-free access before you go.",
        author: "Malaysia Local Guide",
        school: "Public travel guide · demo",
        time: "Today",
        replies: 5,
        demo: true,
      },
      {
        id: "travel-post-2",
        category: "Campus life",
        audience: "travelers",
        title: "Getting oriented near APU",
        body: "Use public meeting points and confirm the route with campus staff. The map and shuttle information in this prototype are not live.",
        author: "Travel community",
        school: "Public travel guide · demo",
        time: "Yesterday",
        replies: 2,
        demo: true,
      },
    ],
    chats: [
      {
        id: "chat-1",
        title: "Aisha R.",
        context: "Ride · APU → Bukit Jalil LRT",
        category: "Ride",
        roles: ["student"],
        unread: 1,
        updatedAt: "2 min ago",
        messages: [
          { id: "m-1", sender: "other", text: "I can meet at the Block C lift lobby.", time: "10:22" },
          { id: "m-2", sender: "you", text: "Great — I need the step-free pickup point.", time: "10:23" },
          { id: "m-3", sender: "other", text: "Sure, I’ll wait by the covered entrance.", time: "10:24" },
        ],
        demo: true,
      },
      {
        id: "chat-2",
        title: "Campus Lunch Group",
        context: "Meal · Group order",
        category: "Meal",
        roles: ["student", "merchant"],
        unread: 0,
        updatedAt: "Yesterday",
        messages: [
          { id: "m-4", sender: "other", text: "The order closes at 11:15. Please confirm your portion.", time: "Yesterday" },
        ],
        demo: true,
      },
      {
        id: "chat-3",
        title: "Haziq M.",
        context: "Marketplace · Desk lamp",
        category: "Marketplace",
        roles: ["student"],
        unread: 0,
        updatedAt: "Yesterday",
        messages: [
          { id: "m-5", sender: "other", text: "Collection is at the public entrance.", time: "Yesterday" },
        ],
        demo: true,
      },
    ],
    deals: [
      {
        id: "deal-1",
        title: "Campus Lunch Set",
        description: "Nasi Lemak + drink · group pickup at Block C",
        price: "RM 12.00",
        joined: 8,
        minimum: 10,
        status: "Recruiting",
        demo: true,
      },
      {
        id: "deal-2",
        title: "Vegetarian Bento",
        description: "Veggie rice bowl · ingredient details to be confirmed by merchant",
        price: "RM 14.00",
        joined: 12,
        minimum: 10,
        status: "Ready for merchant confirmation",
        demo: true,
      },
    ],
    travelListings: [
      {
        id: "trip-1",
        title: "KLIA airport transfer",
        route: "APU · Bukit Jalil → KLIA",
        when: "Today · 14:30",
        people: 2,
        category: "Airport transfer",
        demo: true,
      },
      {
        id: "trip-2",
        title: "Explore the city together",
        route: "Bukit Bintang · Kuala Lumpur",
        when: "Tomorrow · 10:00",
        people: 3,
        category: "Activity buddy",
        demo: true,
      },
    ],
    savedPostIds: ["post-3"],
    joinedRideIds: [],
    merchantProfile: {
      storeName: "Campus Lunch Partner · Demo",
      pickupLocation: "APU Block C · public pickup point",
      operatingHours: "Weekdays · 11:00–14:00",
      contact: "Contact details to be confirmed",
      description: "Sample merchant profile. Confirm all menu, ingredient, price and availability details before publishing.",
    },
  };
}
