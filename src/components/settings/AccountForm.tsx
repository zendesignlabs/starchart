export default function AccountForm() {
  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-neutral-200 bg-neutral-50 p-4">
        <h2 className="text-base font-semibold text-neutral-900 mb-2">
          Email and password
        </h2>
        <div className="space-y-2 text-sm text-neutral-700">
          <p>
            Starchart uses Neon Auth for beta account access. Email and password
            changes are managed by the authentication provider, so this settings
            screen does not change login credentials yet.
          </p>
          <p>
            If you need to change the email on your beta account or reset access,
            contact the Starchart team and we’ll handle it manually.
          </p>
        </div>
      </section>
    </div>
  );
}
