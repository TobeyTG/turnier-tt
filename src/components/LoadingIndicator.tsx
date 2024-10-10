export default function LoadingIndicator() {
  return (
    <div className="flex h-screen justify-center">
      <div className="h-32 w-32 animate-spin rounded-full border-b-2 border-t-2 border-blue-500 text-black" />
    </div>
  );
}
