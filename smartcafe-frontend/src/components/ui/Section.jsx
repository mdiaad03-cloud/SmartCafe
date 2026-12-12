function Section({ title, className = "", children }) {
  return (
    <section className={className}>
      {title && (
        <h2 className="font-display text-xl font-bold text-ink mb-4">{title}</h2>
      )}
      {children}
    </section>
  );
}
export default Section;
