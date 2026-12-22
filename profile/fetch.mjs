import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN is unset. Keeping the current public snapshot.');
  process.exit(0);
}

const source = new URL('./config.json', import.meta.url);
const { username } = JSON.parse(await readFile(source, 'utf8'));
const query = `
query Profile($login: String!, $after: String, $withCalendar: Boolean!) {
  user(login: $login) {
    followers { totalCount }
    contributionsCollection @include(if: $withCalendar) {
      totalCommitContributions
      totalPullRequestContributions
      totalIssueContributions
      contributionCalendar {
        weeks { contributionDays { date contributionCount contributionLevel } }
      }
    }
    repositories(first: 50, after: $after, privacy: PUBLIC, ownerAffiliations: OWNER) {
      totalCount
      pageInfo { hasNextPage endCursor }
      nodes {
        name
        stargazerCount
        isFork
        languages(first: 100, orderBy: {field: SIZE, direction: DESC}) {
          edges { size node { name } }
        }
      }
    }
  }
}`;

const levels = { NONE: 0, FIRST_QUARTILE: 1, SECOND_QUARTILE: 2, THIRD_QUARTILE: 3, FOURTH_QUARTILE: 4 };
const repositoryLanguages = new Map();
let after = null, calendar, stats;
do {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'neon-profile-cards',
    },
    body: JSON.stringify({ query, variables: { login: username, after, withCalendar: after === null } }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) throw new Error(`GitHub GraphQL returned HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length || !data?.user) {
    throw new Error(errors?.map(error => error.message).join('; ') || 'GitHub user was not found');
  }
  const { contributionsCollection, repositories, followers } = data.user;
  if (!after) {
    const { totalCommitContributions, totalPullRequestContributions, totalIssueContributions, contributionCalendar } = contributionsCollection;
    calendar = contributionCalendar.weeks.flatMap(week => week.contributionDays.map(day => ({
      date: day.date, count: day.contributionCount, level: levels[day.contributionLevel],
    })));
    if (!calendar.length || calendar.some(day => day.level === undefined)) throw new Error('GitHub returned an invalid contribution calendar');
    stats = {
      commits: totalCommitContributions, prs: totalPullRequestContributions, issues: totalIssueContributions,
      stars: 0, repos: repositories.totalCount, followers: followers.totalCount,
    };
  }
  for (const repo of repositories.nodes) {
    stats.stars += repo.stargazerCount;
    if (repo.isFork || repo.name.toLowerCase() === username.toLowerCase()) continue;
    for (const { node, size } of repo.languages.edges) {
      repositoryLanguages.set(node.name, (repositoryLanguages.get(node.name) ?? 0) + size);
    }
  }
  if (repositories.pageInfo.hasNextPage && !repositories.pageInfo.endCursor) throw new Error('Missing pagination cursor');
  after = repositories.pageInfo.hasNextPage ? repositories.pageInfo.endCursor : null;
} while (after);

const snapshot = {
  updated: new Date().toISOString().slice(0, 10),
  stats,
  calendar: calendar.sort((a, b) => a.date.localeCompare(b.date)),
  languages: Object.fromEntries([...repositoryLanguages].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))),
};
const directory = new URL('./data/', import.meta.url);
await mkdir(directory, { recursive: true });
const temporary = new URL('github.json.tmp', directory);
await writeFile(temporary, JSON.stringify(snapshot, null, 2) + '\n');
await rename(temporary, new URL('github.json', directory));
console.log(`Fetched ${snapshot.calendar.length} days for @${username}.`);
