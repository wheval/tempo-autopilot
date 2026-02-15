# Tempo Autopilot

**Autonomous Liquidity & Peg Stabilization Engine for Tempo DEX**

Tempo Autopilot is an on-chain autonomous market-making agent that provides continuous liquidity around the stablecoin peg, captures spread revenue via flip orders, and dynamically adjusts to market conditions — all while operating under strict risk constraints.

> Tempo Autopilot aligns profit incentives with peg stability.

---

## Architecture

```
┌─────────────────────────────────────────────────────┐
│                  TEMPO AUTOPILOT                     │
│                                                      │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │ Market   │  │ Spread   │  │  Flip Order      │  │
│  │ Data     │──│ Model    │──│  Engine           │  │
│  │ Engine   │  │          │  │                   │  │
│  └──────────┘  └──────────┘  └──────────────────┘  │
│       │              │               │               │
│  ┌──────────┐  ┌──────────┐  ┌──────────────────┐  │
│  │Volatility│  │Inventory │  │  Risk Controls   │  │
│  │Estimator │  │ Tracker  │  │  Engine           │  │
│  └──────────┘  └──────────┘  └──────────────────┘  │
│                      │                               │
│               ┌──────────────┐                       │
│               │ Performance  │                       │
│               │ Tracker      │                       │
│               └──────────────┘                       │
│                      │                               │
│               ┌──────────────┐                       │
│               │   REST API   │◄──── Dashboard        │
│               └──────────────┘                       │
└─────────────────────────────────────────────────────┘
```

### Core Engines

| Engine | Purpose |
|---|---|
| **Market Data** | Fetches orderbook, computes mid-price, scans tick levels |
| **Volatility Estimator** | Rolling std-dev of price changes, regime classification (LOW/MED/HIGH) |
| **Peg Stress Index** | Composite 0-100 score from deviation + spread + depth imbalance |
| **Spread Model** | Adaptive spread = f(base, volatility, PSI, inventory skew) |
| **Inventory Tracker** | On-chain balance monitoring, skew calculation, size adjustment |
| **Flip Order Engine** | Places/cancels Tempo-native flip orders with asymmetric sizing |
| **Risk Controls** | Kill switches, exposure limits, daily loss caps, mode transitions |
| **Performance Tracker** | PnL, fees, spread captured, win rate, uptime |

### Agent Modes

| Mode | Behavior |
|---|---|
| **NORMAL** | Full market making with standard spreads |
| **DEFENSIVE** | Wider spreads, reduced order count, tighter tick range |
| **PAUSED** | All orders cancelled, waiting for conditions to improve |

---

## Quick Start

### Prerequisites

- Node.js 18+
- npm 9+
- A Tempo testnet wallet with funds ([Faucet](https://faucet.tempo.xyz))

### Setup

```bash
# Clone
git clone <repo-url> tempo-autopilot
cd tempo-autopilot

# Install dependencies
npm install

# Configure
cp agent/.env.example agent/.env
# Edit agent/.env with your private key
```

### Run

```bash
# Start both agent + dashboard
npm run dev

# Or run separately:
npm run agent      # Agent on port 3001
npm run dashboard  # Dashboard on port 3000
```

Open **http://localhost:3000** to view the dashboard.

---

## Configuration

### Environment Variables (agent/.env)

| Variable | Description | Default |
|---|---|---|
| `PRIVATE_KEY` | Agent wallet private key | Required |
| `RPC_URL` | Tempo RPC endpoint | `https://rpc.moderato.tempo.xyz` |
| `BASE_TOKEN` | Base token address (AlphaUSD) | `0x20c0...0001` |
| `QUOTE_TOKEN` | Quote token address (pathUSD) | `0x20c0...0000` |
| `MAX_POSITION_SIZE` | Maximum portfolio value | `50000` |
| `MAX_DAILY_LOSS` | Daily loss limit before pause | `500` |
| `PEG_DEVIATION_KILL_SWITCH` | Max peg deviation before halt | `0.02` |
| `INITIAL_CAPITAL` | Starting capital reference | `100000` |
| `API_PORT` | REST API port | `3001` |

### Policy Parameters (in config.ts)

| Parameter | Description | Default |
|---|---|---|
| `baseSpreadBps` | Neutral spread | 15 (0.15%) |
| `minSpreadBps` | Floor spread | 10 (0.10%) |
| `maxSpreadBps` | Ceiling spread | 100 (1.00%) |
| `orderSizeUsd` | Per-order size | $200 |
| `maxOrdersPerSide` | Concurrent orders per side | 3 |
| `loopIntervalMs` | Agent cycle time | 10,000ms |

---

## Adaptive Spread Formula

```
spread = baseSpread + volatilityAdj + pegStressAdj
bidSpread = spread + inventoryBidAdj
askSpread = spread + inventoryAskAdj
```

| Volatility | Adjustment |
|---|---|
| LOW (σ < 0.03%) | +0 bps |
| MEDIUM | +5 bps |
| HIGH (σ > 0.1%) | +20 bps |

| PSI Range | Adjustment |
|---|---|
| 0-30 | +0 bps |
| 30-60 | +5 to +15 bps (linear) |
| 60-100 | +15 to +50 bps (accelerating) |

**Inventory skew** shifts spreads asymmetrically to encourage rebalancing.

---

## API Endpoints

| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check |
| `GET` | `/api/state` | Full agent state snapshot |
| `GET` | `/api/decisions` | Recent decision log |
| `GET` | `/api/performance` | Performance metrics |
| `POST` | `/api/pause` | Pause the agent |
| `POST` | `/api/resume` | Resume the agent |
| `POST` | `/api/config` | Update config at runtime |

---

## Project Structure

```
tempo-autopilot/
├── agent/                    # Backend agent service
│   └── src/
│       ├── index.ts          # Entry point
│       ├── agent.ts          # Main orchestration loop
│       ├── api.ts            # REST API server
│       ├── client.ts         # Viem + Tempo client setup
│       ├── config.ts         # Configuration loader
│       ├── types.ts          # Core type definitions
│       ├── engines/
│       │   ├── market-data.ts    # Orderbook + volatility + PSI
│       │   ├── spread-model.ts   # Adaptive spread calculation
│       │   ├── inventory.ts      # Balance tracking + skew
│       │   ├── flip-orders.ts    # Order placement/management
│       │   ├── risk.ts           # Risk controls + mode logic
│       │   └── performance.ts    # PnL + metrics tracking
│       └── utils/
│           ├── logger.ts         # Structured logging
│           └── tick-math.ts      # Tempo tick calculations
├── dashboard/                # Next.js monitoring UI
│   └── src/
│       ├── app/page.tsx          # Main dashboard page
│       ├── components/           # UI components
│       │   ├── ActiveOrdersTable.tsx
│       │   ├── DecisionLog.tsx
│       │   ├── InventoryGauge.tsx
│       │   ├── MetricCard.tsx
│       │   ├── PegStressGauge.tsx
│       │   ├── ProgressBar.tsx
│       │   ├── SpreadVisualizer.tsx
│       │   └── StatusBadge.tsx
│       ├── hooks/useAgentState.ts
│       └── lib/types.ts
└── package.json              # Workspace root
```

---

## Testnet Tokens

| Token | Address |
|---|---|
| AlphaUSD | `0x20c0000000000000000000000000000000000001` |
| BetaUSD | `0x20c0000000000000000000000000000000000002` |
| pathUSD | `0x20c0000000000000000000000000000000000000` |

---

## Why Tempo Autopilot

- **Tempo-native**: Built specifically for Tempo's tick model and flip orders
- **Adaptive**: Responds to volatility, peg stress, and inventory imbalance
- **Risk-first**: Kill switches, loss limits, and defensive mode built in
- **Institutional-grade**: Professional spread logic with asymmetric adjustments
- **Aligned incentives**: Profit generation directly improves peg stability

---

## License

MIT
