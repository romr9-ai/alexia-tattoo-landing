import ApplicationForm from "../components/ApplicationForm";

export default function Home() {
  return (
    <main className="min-h-screen w-full bg-transparent font-serif text-white">
      <div className="flex min-h-screen w-full items-center justify-center px-4 md:px-6">
        <ApplicationForm />
      </div>
    </main>
  );
}
