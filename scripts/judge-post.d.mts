export declare function parseJudgeArgs(argv: string[]):
  | { args: { pr: string; verdict: "ACCEPT" | "REJECT"; reason: string }; error?: undefined }
  | { error: string; args?: undefined };

export declare function judgeStatus(input: {
  verdict: "ACCEPT" | "REJECT";
  headSha: string;
  reason: string;
}): { state: "success" | "failure"; context: string; description: string };
