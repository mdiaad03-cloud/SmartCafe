import Badge from "../ui/Badge";
function Hero({ leftDrinkImage, rightDrinkImage }) {
  return (
    <div className="container mt-1 mb-5">
      <div className="relative rounded-[28px] bg-brand px-6 py-4 sm:px-8 sm:py-5 md:px-10 md:py-5 overflow-hidden">
        <div className="max-w-xl relative z-10">
          <Badge variant="dark" className="text-[10px] tracking-[0.14em] uppercase px-3 py-1 mb-2.5">
            SCAN · PICK · SIP TOGETHER
          </Badge>
          <h1 className="font-display text-2xl sm:text-3xl md:text-4xl font-extrabold leading-[1.02] tracking-tight text-ink uppercase mb-2">
            THE MENU, STRAIGHT FROM THE BAR<span className="text-coral">.</span>
          </h1>
          <p className="text-xs sm:text-sm text-ink/80 max-w-md leading-relaxed">
            Every drink is built to order at your table. Scan the QR, pick yours, and watch the shared cart fill up.
          </p>
        </div>
        {rightDrinkImage && (
          <img src={rightDrinkImage} alt="Featured iced berry drink" className="hidden md:block absolute -top-4 right-10 w-28 aspect-[4/5] object-cover rotate-6 rounded-2xl shadow-xl pointer-events-none" />
        )}
        {leftDrinkImage && (
          <img src={leftDrinkImage} alt="Featured iced coffee" className="hidden md:block absolute -bottom-5 right-40 w-28 aspect-[4/5] object-cover -rotate-6 rounded-2xl shadow-xl pointer-events-none" />
        )}
      </div>
    </div>
  );
}
export default Hero;
