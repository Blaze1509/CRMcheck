/** Frame for pages opened from an emailed link, outside the signed-in workspace. */
export default function LinkPageShell({ title, children }) {
  return (
    <div className="crm-public-page min-h-screen bg-canvas py-8 sm:py-12 px-4">
      <div className="max-w-2xl mx-auto crm-panel bg-white rounded-lg border border-stroke overflow-hidden">
        <header className="bg-charcoal-dark px-6 py-6 sm:px-8"><h1 className="text-2xl font-bold text-white">{title}</h1></header>
        <div className="p-6 sm:p-8 space-y-6">{children}</div>
      </div>
    </div>
  );
}
