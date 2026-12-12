# Tidegrove 3D Controls, Camera & Wayfarer Ergonomics

## Desktop Controls (Mouse + Trackpad + Keyboard)
- `W A S D` / `Arrow Keys`: Follow turns with A and D and backpedals on S. Free and Overhead strafe. Check soft acceleration, tangential sliding and camera clearance.
- `Shift`: Breeze-glide sprint with subtle cloak flare and golden petal trail.
- `Space`: Joyful parabolic hop (works even right after pressing a HUD button — HUD buttons never hold keyboard focus!).
- `E` / `Enter`: Interact with nearest highlighted plant or station.
- `1`–`4`: Cast Water / Sow Seed / Branch (MCP) / Storm Sight (MCP).
- `C` cycles Follow, Free and Overhead. `R` recentres behind the Wayfarer. `V` waves.
- `Left-Drag` or `Right-Drag`: Silky inertial camera orbit with damped glide and zero auto-follow fighting for 4.5s after release.
- `Click Ground`: Click-to-walk with a quiet warm-gold landing ring.
- `Click Plant / Station`: Walks beside target and opens compact inspection plate.
- `Scroll / Trackpad Pinch`: Smooth damped zoom across `[2.45, 18]` units with trackpad `deltaMode` and `ctrlKey` normalization.

## Touch & Mobile Controls (True Touch Devices Only)
- **Dynamic Touch Pad:** No permanent white bullseye sits in the corner. Touching and dragging on the lower-left third spawns a subtle, translucent smoked-walnut directional ring centered on the initial touch point and fades out on release.
- **Right/Upper Drag:** Smooth 1-finger camera orbit.
- **2-Finger Pinch:** Smooth camera zoom.
- **Tap:** Walk to ground or select plant/station.

## Portrait / Character Studio Camera Mode
- When `portraitFocus` is enabled (Character Studio drawer open), camera smoothly eases to `[wayfarer + forward * 2.9 + right * 0.65, height + 1.15]` looking slightly off-center at the Wayfarer's face and cloak so the character stands luminously beside the open right-hand customization drawer while updating live in 3D!
