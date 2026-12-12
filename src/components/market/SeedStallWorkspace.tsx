"use client";

import { gardenFetch } from "@/components/shell/garden-session";
import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import type { GardenWallet, MarketCatalogItem } from "@/contracts/garden-economy";
import type { IdeaSummaryView } from "@/contracts/types";
import { GardenGlyph, IllustratedWorldHero, PlantSprite, STALL_UPGRADE_ART } from "@/components/art/GardenSprites";
import { GARDEN_REFRESH_EVENT, useGardenShell } from "@/components/shell/GardenShell";
import { EmptyClearing, SpeciesBadge, StoryButton, WoodStakeLabel } from "@/components/ui/GardenPrimitives";
import "./market.css";

interface PortableSeedPacket {
  schema: string;
  exportedAt: string;
  title: string;
  species: string;
  verbatimText: string;
  tags: string[];
  openQuestions?: string[];
  stance?: string;
  ringCount?: number;
}

const CAN_LABELS: Record<GardenWallet["wateringCanTier"], string> = {
  tin: "Tin Can (+10 Dew)",
  brass: "Heirloom Brass (+15 Dew)",
  starlight: "Starlight Brass (+20 Dew)",
};

function downloadPacketFile(packet: PortableSeedPacket) {
  const slug = packet.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 44) || "idea-seed";
  const url = URL.createObjectURL(new Blob([JSON.stringify(packet, null, 2)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slug}.ideabranch.seed.json`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const packetFromListing = (item: MarketCatalogItem): PortableSeedPacket => ({
  schema: "idea-branch-seed-packet-v1", exportedAt: item.createdAt, title: item.title,
  species: item.species, verbatimText: item.payloadSeedText ?? item.description, tags: item.payloadTags,
});

function UpgradeEmblem({ itemId }: { itemId: string }) {
  const art = itemId.includes("brass_can")
    ? STALL_UPGRADE_ART.brass_can
    : itemId.includes("lanterns")
      ? STALL_UPGRADE_ART.lanterns
      : itemId.includes("butterflies")
        ? STALL_UPGRADE_ART.butterflies
        : STALL_UPGRADE_ART.mystery_pack;
  return <img src={art.src} width={Math.round((52 * art.w) / art.h)} height={52} alt="" decoding="async" draggable={false} />;
}

function PricePill({ currency, price }: { currency: MarketCatalogItem["currency"]; price: number }) {
  const isSun = currency === "sunbeams";
  return (
    <span className={`price-pill${isSun ? "" : " price-pill--dew"}`}>
      <GardenGlyph name={isSun ? "sun" : "droplet"} tone={isSun ? "sun" : "dew"} size={16} />
      {price} {isSun ? "Sunbeams" : "Dewdrops"}
    </span>
  );
}

export function SeedStallWorkspace() {
  const { wallet: shellWallet, refreshWallet, playGardenChime, showRewardToast } = useGardenShell();
  const [localWallet, setLocalWallet] = useState<GardenWallet | null>(null);
  const [items, setItems] = useState<MarketCatalogItem[]>([]);
  const [ideas, setIdeas] = useState<IdeaSummaryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [listingBusy, setListingBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [selectedIdeaId, setSelectedIdeaId] = useState("");
  const [listingPrice, setListingPrice] = useState(35);
  const [latestPacket, setLatestPacket] = useState<PortableSeedPacket | null>(null);
  const [copiedPacket, setCopiedPacket] = useState(false);

  const activeWallet = localWallet ?? shellWallet;

  const loadStall = useCallback(async () => {
    try {
      const [mktRes, ideasRes] = await Promise.all([
        gardenFetch("/api/market", { cache: "no-store" }),
        gardenFetch("/api/ideas?limit=100", { cache: "no-store" }),
      ]);
      if (mktRes.ok) {
        const data = (await mktRes.json()) as { wallet: GardenWallet; items: MarketCatalogItem[] };
        setLocalWallet(data.wallet);
        setItems(data.items ?? []);
      }
      if (ideasRes.ok) setIdeas(((await ideasRes.json()) as { ideas: IdeaSummaryView[] }).ideas ?? []);
    } catch {
      setErrorMsg("Could not reach the Seed Stall right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStall();
    const onRefresh = () => void loadStall();
    window.addEventListener(GARDEN_REFRESH_EVENT, onRefresh);
    return () => window.removeEventListener(GARDEN_REFRESH_EVENT, onRefresh);
  }, [loadStall]);

  const shareableIdeas = useMemo(() => ideas.filter((i) => i.privacy.clientReadable && i.state !== "archived"), [ideas]);
  const privateCount = useMemo(() => ideas.filter((i) => !i.privacy.clientReadable).length, [ideas]);

  useEffect(() => {
    if (!selectedIdeaId && shareableIdeas.length > 0) setSelectedIdeaId(shareableIdeas[0].id);
    else if (selectedIdeaId && !shareableIdeas.some((i) => i.id === selectedIdeaId)) setSelectedIdeaId(shareableIdeas[0]?.id ?? "");
  }, [shareableIdeas, selectedIdeaId]);

  const upgrades = useMemo(() => items.filter((i) => i.kind === "upgrade"), [items]);
  const bazaarItems = useMemo(() => items.filter((i) => i.kind === "seed_pack" || i.kind === "community_idea"), [items]);
  const userListings = useMemo(() => items.filter((i) => i.kind === "user_listing"), [items]);

  const canAfford = (item: MarketCatalogItem) =>
    Boolean(activeWallet && (item.currency === "sunbeams" ? activeWallet.sunbeams : activeWallet.dewdrops) >= item.price);

  const handlePurchase = async (item: MarketCatalogItem) => {
    setErrorMsg(null);
    setBusyId(item.id);
    try {
      const res = await gardenFetch("/api/market", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "purchase", itemId: item.id }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setErrorMsg(data?.message ?? `Could not complete trade (${res.status}).`); return; }
      if (data.wallet) { setLocalWallet(data.wallet); await refreshWallet(data.wallet); }
      setItems((prev) => prev.map((it) => (it.id === item.id ? { ...it, owned: true } : it)));
      playGardenChime(item.kind === "upgrade" ? "coin" : "plant");
      showRewardToast(data.message ?? `Acquired ${item.title}`);
      window.dispatchEvent(new CustomEvent(GARDEN_REFRESH_EVENT));
    } catch {
      setErrorMsg("Trade stalled — check your connection and try again.");
    } finally {
      setBusyId(null);
    }
  };

  const handleListIdea = async (event: FormEvent) => {
    event.preventDefault();
    if (!selectedIdeaId) return;
    setErrorMsg(null);
    setListingBusy(true);
    try {
      const res = await gardenFetch("/api/market", {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "list_idea", ideaId: selectedIdeaId, price: listingPrice }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) { setErrorMsg(data?.message ?? `Could not share idea (${res.status}).`); return; }
      if (data.wallet) { setLocalWallet(data.wallet); await refreshWallet(data.wallet); }
      if (data.listing) setItems((prev) => [data.listing as MarketCatalogItem, ...prev]);
      if (data.portablePacket) { setLatestPacket(data.portablePacket as PortableSeedPacket); setCopiedPacket(false); }
      playGardenChime("coin");
      showRewardToast("Shared blueprint at your stall!", { sunbeams: 30 });
      window.dispatchEvent(new CustomEvent(GARDEN_REFRESH_EVENT));
    } catch {
      setErrorMsg("Could not share blueprint right now.");
    } finally {
      setListingBusy(false);
    }
  };

  const copyPacket = async (packet: PortableSeedPacket) => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(packet, null, 2));
      setCopiedPacket(true);
      showRewardToast("Copied .ideabranch.seed.json to clipboard");
      window.setTimeout(() => setCopiedPacket(false), 2200);
    } catch {
      setErrorMsg("Clipboard access was blocked — use Download instead.");
    }
  };

  const ledgerStats = [
    { cls: "sun", glyph: "sun" as const, tone: "sun" as const, label: "Sunbeams", val: activeWallet ? String(activeWallet.sunbeams) : "–" },
    { cls: "dew", glyph: "droplet" as const, tone: "dew" as const, label: "Dewdrops", val: activeWallet ? String(activeWallet.dewdrops) : "–" },
    { cls: "can", glyph: "meadow" as const, label: "Watering Can", val: activeWallet ? CAN_LABELS[activeWallet.wateringCanTier] : "Tin Can" },
    { cls: "tend", glyph: "sparkle" as const, tone: "sun" as const, label: "Total Tendings", val: activeWallet ? String(activeWallet.totalWaterings) : "–" },
  ];

  return (
    <main className="garden-page market-room">
      <IllustratedWorldHero
        scene="market"
        size="room"
        eyebrow="Sunbeams & Seed Packets"
        title="The Seed Stall"
        subtitle="Trade earned Sunbeams & Dewdrops for living meadow craft, rare seed packets, or share your own harvested blueprints."
        unlockedUpgrades={activeWallet?.unlockedUpgrades}
      />

      <section className="market-ledger" aria-label="Garden wallet ledger">
        {ledgerStats.map((s) => (
          <div key={s.label} className="market-ledger__stat">
            <span className={`market-ledger__icon market-ledger__icon--${s.cls}`} aria-hidden="true">
              <GardenGlyph name={s.glyph} tone={s.tone} size={22} />
            </span>
            <div className="market-ledger__meta">
              <span className="market-ledger__label">{s.label}</span>
              <span className="market-ledger__val">{s.val}</span>
            </div>
          </div>
        ))}
      </section>

      {errorMsg ? (
        <div className="market-notice" role="alert">
          <span>{errorMsg}</span>
          <StoryButton variant="ghost" size="sm" onClick={() => setErrorMsg(null)}>Dismiss</StoryButton>
        </div>
      ) : null}

      <section className="market-shelf" aria-labelledby="shelf-upgrades">
        <div className="market-shelf__head">
          <div className="market-shelf__titles">
            <h2 id="shelf-upgrades" className="market-shelf__title">Garden Craft Upgrades</h2>
            <p className="market-shelf__sub">Unlock living meadow lanterns, fluttering butterflies, and heirloom brass watering craft.</p>
          </div>
          <WoodStakeLabel tilt={-0.8}>{upgrades.filter((u) => u.owned).length} / {upgrades.length} crafted</WoodStakeLabel>
        </div>
        <div className="market-grid">
          {upgrades.map((item) => {
            const affordable = canAfford(item);
            return (
              <article key={item.id} className={`stall-card${item.owned ? " stall-card--owned" : ""}`}>
                <div className="stall-card__top">
                  <span className="stall-card__art" aria-hidden="true"><UpgradeEmblem itemId={item.id} /></span>
                  <div className="stall-card__badges">
                    <SpeciesBadge species={item.species} />
                    {item.owned ? <span className="owned-pill"><GardenGlyph name="check" size={14} /> In Meadow</span> : null}
                  </div>
                </div>
                <div className="stall-card__body">
                  <h3 className="stall-card__title">{item.title}</h3>
                  <p className="stall-card__subtitle">{item.subtitle}</p>
                  <p className="stall-card__desc">{item.description}</p>
                  <span className="stall-card__seller">Crafted by {item.sellerLabel}</span>
                </div>
                <div className="stall-card__foot">
                  <PricePill currency={item.currency} price={item.price} />
                  {item.owned ? (
                    <StoryButton variant="paper" size="sm" disabled icon={<GardenGlyph name="check" size={16} />}>Unlocked</StoryButton>
                  ) : (
                    <StoryButton variant={item.currency === "dewdrops" ? "water" : "sun"} size="sm" disabled={busyId === item.id || !affordable} onClick={() => void handlePurchase(item)}>
                      {busyId === item.id ? "Crafting…" : affordable ? "Craft Upgrade" : "Earn More"}
                    </StoryButton>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="market-shelf" aria-labelledby="shelf-bazaar">
        <div className="market-shelf__head">
          <div className="market-shelf__titles">
            <h2 id="shelf-bazaar" className="market-shelf__title">Mystery Seed Packs &amp; Community Idea Bazaar</h2>
            <p className="market-shelf__sub">Adopt curated prompts and fellow gardeners&apos; blueprints — each plants directly into your meadow.</p>
          </div>
          <WoodStakeLabel tilt={0.9}>{bazaarItems.length} packets</WoodStakeLabel>
        </div>
        {loading && bazaarItems.length === 0 ? (
          <p className="market-shelf__sub">Arranging the seed jars…</p>
        ) : bazaarItems.length === 0 ? (
          <EmptyClearing title="No seed packets on the shelf yet" body="Reload a garden fixture at the Garden Gate to restock the bazaar." />
        ) : (
          <div className="market-grid market-grid--bazaar">
            {bazaarItems.map((item, idx) => (
              <article key={item.id} className="stall-card">
                <div className="stall-card__top">
                  <span className="stall-card__art" aria-hidden="true">
                    {item.kind === "seed_pack" ? (
                      <img src={STALL_UPGRADE_ART.mystery_pack.src} width={40} height={54} alt="" decoding="async" draggable={false} />
                    ) : (
                      <PlantSprite stage="sprout" size={54} sway={false} swaySeed={idx} />
                    )}
                  </span>
                  <div className="stall-card__badges">
                    <SpeciesBadge species={item.species} label="full" />
                    {item.owned ? <span className="owned-pill">Adopted</span> : null}
                  </div>
                </div>
                <div className="stall-card__body">
                  <h3 className="stall-card__title">{item.title}</h3>
                  <p className="stall-card__subtitle">{item.subtitle}</p>
                  <p className="stall-card__desc">{item.description}</p>
                  <span className="stall-card__seller">Shared by {item.sellerLabel}</span>
                  {item.payloadTags.length > 0 ? (
                    <div className="stall-card__tags">{item.payloadTags.slice(0, 5).map((tag) => <span key={tag} className="stall-tag">#{tag}</span>)}</div>
                  ) : null}
                </div>
                <div className="stall-card__foot">
                  <PricePill currency={item.currency} price={item.price} />
                  <StoryButton variant="primary" size="sm" disabled={busyId === item.id || !canAfford(item)} onClick={() => void handlePurchase(item)}>
                    {busyId === item.id ? "Planting…" : "Adopt & Plant"}
                  </StoryButton>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="market-shelf" aria-labelledby="shelf-harvest">
        <div className="market-shelf__head">
          <div className="market-shelf__titles">
            <h2 id="shelf-harvest" className="market-shelf__title">Your Harvested Stall</h2>
            <p className="market-shelf__sub">List a non-private idea blueprint (+30 Sunbeams) and export a portable <code>.ideabranch.seed.json</code> packet.</p>
          </div>
          <WoodStakeLabel tilt={-0.6}>{userListings.length} listed</WoodStakeLabel>
        </div>
        <div className="harvest-panel">
          <form className="harvest-form" onSubmit={(e) => void handleListIdea(e)}>
            <div className="harvest-field">
              <label className="harvest-field__label" htmlFor="stall-idea-select">Choose a non-private seed from your meadow</label>
              <select id="stall-idea-select" className="harvest-select" value={selectedIdeaId} onChange={(e) => setSelectedIdeaId(e.target.value)} disabled={shareableIdeas.length === 0}>
                {shareableIdeas.length === 0 ? <option value="">Plant a shareable idea in your Meadow first</option> : shareableIdeas.map((idea) => <option key={idea.id} value={idea.id}>{idea.title} ({idea.growthStage})</option>)}
              </select>
            </div>
            <div className="harvest-field">
              <label className="harvest-field__label" htmlFor="stall-price-input">Sunbeam stall price (10–200)</label>
              <div className="harvest-price-row">
                <input type="range" className="harvest-range" aria-label="Sunbeam price slider" min={10} max={200} step={5} value={listingPrice} onChange={(e) => setListingPrice(Number(e.target.value))} />
                <input id="stall-price-input" type="number" className="harvest-num" min={10} max={200} value={listingPrice} onChange={(e) => setListingPrice(Math.max(10, Math.min(200, Number(e.target.value) || 10)))} />
              </div>
            </div>
            <div className="greenhouse-note provenance-greenhouse">
              <GardenGlyph name="shield" size={20} />
              <span>Private Greenhouse seeds ({privateCount} in your garden) stay sealed behind frosted glass and are permanently protected from the Bazaar.</span>
            </div>
            <div>
              <StoryButton type="submit" variant="sun" disabled={listingBusy || !selectedIdeaId} icon={<GardenGlyph name="sun" tone="sun" size={18} />}>
                {listingBusy ? "Packaging Seed…" : "Share at Stall (+30 Sunbeams)"}
              </StoryButton>
            </div>
          </form>

          <div className="packet-box">
            <h3 className="stall-card__title">Portable Seed Packet</h3>
            {latestPacket ? (
              <>
                <p className="stall-card__desc">Ready to share anywhere as a portable <code>.ideabranch.seed.json</code> blueprint.</p>
                <pre className="packet-box__code">{JSON.stringify(latestPacket, null, 2)}</pre>
                <div className="packet-box__actions">
                  <StoryButton variant="paper" size="sm" onClick={() => void copyPacket(latestPacket)}>{copiedPacket ? "Copied JSON" : "Copy Packet"}</StoryButton>
                  <StoryButton variant="primary" size="sm" onClick={() => downloadPacketFile(latestPacket)}>Download .ideabranch.seed.json</StoryButton>
                </div>
              </>
            ) : (
              <p className="stall-card__desc">Share any non-private idea on the left to mint a portable <code>.ideabranch.seed.json</code> packet and collect +30 Sunbeams.</p>
            )}
          </div>
        </div>

        {userListings.length > 0 ? (
          <div className="market-grid market-grid--bazaar">
            {userListings.map((listing) => (
              <article key={listing.id} className="stall-card stall-card--owned">
                <div className="stall-card__top">
                  <SpeciesBadge species={listing.species} label="full" />
                  <PricePill currency="sunbeams" price={listing.price} />
                </div>
                <div className="stall-card__body">
                  <h3 className="stall-card__title">{listing.title}</h3>
                  <p className="stall-card__subtitle">{listing.subtitle}</p>
                  <p className="stall-card__desc">{listing.description}</p>
                </div>
                <div className="stall-card__foot">
                  <span className="stall-card__seller">{listing.sellerLabel}</span>
                  <StoryButton variant="paper" size="sm" onClick={() => downloadPacketFile(packetFromListing(listing))}>Download .seed.json</StoryButton>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </main>
  );
}
