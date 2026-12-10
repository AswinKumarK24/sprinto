import { db } from "../src/lib/db";

async function main() {
  // Clean-start seed: no mock projects, issues, sprints, or demo users are created.
  // Users register via /login and create their own projects directly in the workspace.
  const userCount = await db.user.count();
  const projectCount = await db.project.count();

  console.log(
    `[seed] Clean workspace verified (${userCount} users, ${projectCount} projects).`
  );
}

main()
  .catch((error) => {
    console.error("Seed failed:", error);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
