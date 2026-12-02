
export type IntentType =
  | "retrieve"
  | "compare"
  | "summarize"
  | "trend"
  | "rank"
  | "unknown";

export interface IntentDefinition {
  type: IntentType;
  phrases: string[][];
  priority: number;
}

export const INTENT_DEFINITIONS: IntentDefinition[] = [
  {
    type: "compare",
    phrases: [
      ["compare"],
      ["comparison"],
      ["versus"],
      ["vs"],
      ["difference", "between"],
    ],
    priority: 5,
  },
  
{
  type: "summarize",
  phrases: [
    ["summarize"],
    ["summary"],
    ["overview"],
    ["give", "an", "overview"],
    ["give", "me", "an", "overview"],
    ["details"],
    ["detail"],
    ["information"],
    ["tell", "me", "about"],
    ["what", "do", "you", "know", "about"],
    ["complete", "profile"],
    ["school", "details"],
    ["school", "information"],
  ],
  priority: 4,
},

  {
    type: "trend",
    phrases: [
      ["trend"],
      ["trends"],
      ["over", "time"],
      ["year", "over", "year"],
      ["yearly", "change"],
    ],
    priority: 4,
  },
  {
    type: "rank",
    phrases: [
      ["rank"],
      ["ranking"],
      ["top"],
      ["highest"],
      ["lowest"],
      ["bottom"],
    ],
    priority: 4,
  },
  {
    type: "retrieve",
    phrases: [
      ["show"],
      ["get"],
      ["find"],
      ["fetch"],
      ["display"],
      ["list"],
      ["give", "me"],
      ["what", "is"],
    ],
    priority: 1,
  },
];
