import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr, formatUSDC } from "./utils";
import { parseEther } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "title", type: "string" }, { name: "description", type: "string" }, { name: "goal", type: "uint256" }, { name: "durationDays", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "fund", type: "function", stateMutability: "payable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "withdraw", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "refund", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getAll", type: "function", stateMutability: "view", inputs: [{ name: "count", type: "uint256" }], outputs: [{ name: "creators", type: "address[]" }, { name: "titles", type: "string[]" }, { name: "goals", type: "uint256[]" }, { name: "raised", type: "uint256[]" }, { name: "deadlines", type: "uint256[]" }, { name: "statuses", type: "uint8[]" }] },
  { name: "myContribution", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "total", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
  { name: "totalCampaigns", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#4ade80";
const STATUS_LABELS = ["Active", "Funded", "Failed", "Withdrawn"];
const STATUS_COLORS = ["#38bdf8", "#4ade80", "#ef4444", "#a78bfa"];

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"browse" | "create">("browse");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [goal, setGoal] = useState("0.1");
  const [days, setDays] = useState(7);
  const [fundId, setFundId] = useState("");
  const [fundAmount, setFundAmount] = useState("0.01");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: totalData, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "total" });
  const { data: allData, refetch: refetchAll } = useReadContract({ address: ADDR, abi: ABI, functionName: "getAll", args: [BigInt(20)] });

  useEffect(() => { if (isSuccess) { refetch(); refetchAll(); setTitle(""); setDesc(""); setTxHash(undefined); setTab("browse"); } }, [isSuccess]);

  function doCreate() {
    writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [title, desc, parseEther(goal), BigInt(days)] }, { onSuccess: h => setTxHash(h) });
  }

  function doFund() {
    writeContract({ address: ADDR, abi: ABI, functionName: "fund", args: [BigInt(fundId)], value: parseEther(fundAmount) }, { onSuccess: h => setTxHash(h) });
  }

  const total = Number(totalData ?? 0);
  const creators = (allData as any)?.[0] ?? [];
  const titles = (allData as any)?.[1] ?? [];
  const goals = (allData as any)?.[2] ?? [];
  const raised = (allData as any)?.[3] ?? [];
  const deadlines = (allData as any)?.[4] ?? [];
  const statuses = (allData as any)?.[5] ?? [];

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>🏊 CrowdPool</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{total} campaigns</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["browse", "create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: tab === t ? "#000" : "#94a3b8", fontWeight: 600, fontSize: 13 }}>
              {t === "browse" ? "Campaigns" : "Start Campaign"}
            </button>
          ))}
        </div>

        {tab === "browse" && (
          <div>
            <div style={{ background: "#1e293b", borderRadius: 12, padding: 16, marginBottom: 16 }}>
              <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 8 }}>Fund a campaign</div>
              <div style={{ display: "flex", gap: 8, marginBottom: 8 }}>
                <input value={fundId} onChange={e => setFundId(e.target.value)} placeholder="Campaign ID" type="number" style={{ flex: 1, background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "8px 10px", color: "#e2e8f0", fontSize: 13 }} />
                <input value={fundAmount} onChange={e => setFundAmount(e.target.value)} placeholder="USDC" type="number" step="0.001" style={{ flex: 1, background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "8px 10px", color: "#e2e8f0", fontSize: 13 }} />
                <button onClick={doFund} disabled={!fundId || !fundAmount || isPending} style={{ padding: "8px 16px", background: ACCENT, color: "#000", border: "none", borderRadius: 8, cursor: "pointer", fontWeight: 700, fontSize: 13 }}>
                  {isPending ? "..." : "Fund"}
                </button>
              </div>
            </div>
            {creators.length === 0 ? (
              <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>No campaigns yet. Start one!</div>
            ) : (
              creators.map((_: any, i: number) => {
                const pct = goals[i] > 0 ? Math.min(100, Number(raised[i] * BigInt(100) / goals[i])) : 0;
                const now = Math.floor(Date.now() / 1000);
                const isExpired = now > Number(deadlines[i]);
                return (
                  <div key={i} style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 10, borderLeft: `3px solid ${STATUS_COLORS[statuses[i]]}` }}>
                    <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
                      <div style={{ fontWeight: 600, color: "#e2e8f0", fontSize: 15 }}>{titles[i]}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 10, color: STATUS_COLORS[statuses[i]], fontWeight: 600 }}>{STATUS_LABELS[statuses[i]]}</span>
                        <span style={{ fontSize: 11, color: "#475569" }}>#{total - 1 - i}</span>
                      </div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, marginBottom: 8 }}>
                      <span style={{ color: ACCENT, fontWeight: 700 }}>{formatUSDC(raised[i])} USDC</span>
                      <span style={{ color: "#64748b" }}>goal: {formatUSDC(goals[i])}</span>
                    </div>
                    <div style={{ background: "#334155", borderRadius: 4, height: 6, marginBottom: 8 }}>
                      <div style={{ width: `${pct}%`, height: "100%", background: ACCENT, borderRadius: 4, transition: "width 0.3s" }} />
                    </div>
                    <div style={{ fontSize: 11, color: "#475569" }}>
                      by {shortAddr(creators[i])} • {isExpired ? `Ended ${formatDistanceToNow(Number(deadlines[i]))}` : `Ends ${formatDistanceToNow(Number(deadlines[i]))}`} • {pct}% funded
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === "create" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet first</div> : (
              <>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Campaign title</div>
                  <input value={title} onChange={e => setTitle(e.target.value)} placeholder="e.g. Fund my open source project" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 14, boxSizing: "border-box" }} />
                </div>
                <div style={{ marginBottom: 12 }}>
                  <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Description</div>
                  <textarea value={desc} onChange={e => setDesc(e.target.value)} placeholder="What are you raising funds for?" rows={3} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, resize: "vertical", boxSizing: "border-box" }} />
                </div>
                <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Goal (USDC)</div>
                    <input value={goal} onChange={e => setGoal(e.target.value)} type="number" step="0.01" min="0.001" style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box" }} />
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ color: "#94a3b8", fontSize: 13, marginBottom: 6 }}>Duration: <span style={{ color: ACCENT }}>{days}d</span></div>
                    <input type="range" min={1} max={90} value={days} onChange={e => setDays(Number(e.target.value))} style={{ width: "100%", accentColor: ACCENT, marginTop: 12 }} />
                  </div>
                </div>
                <button onClick={doCreate} disabled={!title || !goal || isPending} style={{ width: "100%", padding: 12, background: title && goal ? ACCENT : "#334155", color: "#000", border: "none", borderRadius: 8, cursor: title && goal ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Creating..." : isSuccess ? "✅ Created!" : "Launch Campaign"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
