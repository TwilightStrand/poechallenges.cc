import { IMPORT_PAYLOAD_VERSION } from "@/schemas";

export const POE_HOSTNAMES = ["www.pathofexile.com", "pathofexile.com"];

export const HEADER_PROFILE_SELECTORS = [
	'.loggedInStatus a[href*="/account/view-profile/"]',
	'#statusBar a[href*="/account/view-profile/"]',
	'.statusBar a[href*="/account/view-profile/"]',
	'header a[href*="/account/view-profile/"]',
	'#header a[href*="/account/view-profile/"]',
	'.header a[href*="/account/view-profile/"]',
];

export function generateBookmarkletCode(trackerUrl: string): string {
	const code = String.raw`
(function(){
  var TRACKER = ${JSON.stringify(trackerUrl)};
  var HOSTS = ${JSON.stringify(POE_HOSTNAMES)};
  var SELECTORS = ${JSON.stringify(HEADER_PROFILE_SELECTORS)};
  var HOWTO = 'Sign in at https://www.pathofexile.com, open your profile, choose the Challenges tab, then click PoE Import again.';

  if (HOSTS.indexOf(location.hostname) === -1) {
    alert('PoE Import only works on pathofexile.com.\n\n' + HOWTO);
    return;
  }

  function readable(segment) {
    try { return decodeURIComponent(segment); } catch (e) { return segment; }
  }

  var profileMatch = location.pathname.match(/^\/account\/view-profile\/([^\/?#]+)(?:\/([^\/?#]+))?/);
  var onChallengesPage = !!profileMatch && profileMatch[2] === 'challenges';
  var els = document.querySelectorAll('.achievement.clearfix');

  if (!els.length) {
    if (onChallengesPage) {
      alert('No challenges found on this page. Wait for it to finish loading and try again. If the profile is private, sign in as its owner.');
      return;
    }
    var account = profileMatch ? profileMatch[1] : '';
    for (var i = 0; !account && i < SELECTORS.length; i++) {
      var link = document.querySelector(SELECTORS[i]);
      var hrefMatch = link ? (link.getAttribute('href') || '').match(/\/account\/view-profile\/([^\/?#]+)/) : null;
      if (hrefMatch) account = hrefMatch[1];
    }
    if (!account) {
      alert('Could not find your account name on this page.\n\n' + HOWTO);
      return;
    }
    alert('Opening the challenges page for ' + readable(account) + '. Click PoE Import again once it has loaded.');
    location.href = location.origin + '/account/view-profile/' + account + '/challenges';
    return;
  }

  var seasonSel = document.querySelector('select[name="season"]');
  var leagueId = seasonSel && seasonSel.value ? seasonSel.value.toLowerCase() : 'unknown';
  var accountName = profileMatch ? readable(profileMatch[1]) : '';

  var challenges = [];
  els.forEach(function(el, index) {
    var detailEl = el.querySelector('.completion-detail');
    var detailSpan = detailEl ? detailEl.querySelector('span') : null;
    var nameEl = el.querySelector('h2, h3, .title, .name');

    var subtasks = [];
    el.querySelectorAll('.items li').forEach(function(li, si) {
      var text = li.textContent.replace(/\s+/g, ' ').trim();
      var counterMatch = text.match(/\((\d[\d,]*)\/(\d[\d,]*)\)\s*$/);
      var subtask = {
        id: (index + 1) + '-' + (si + 1),
        name: text.replace(/\s*\(\d[\d,]*\/\d[\d,]*\)\s*$/, '').slice(0, 300),
        completed: li.classList.contains('finished')
      };
      if (counterMatch) subtask.counter = parseInt(counterMatch[1].replace(/,/g, ''), 10);
      subtasks.push(subtask);
    });

    challenges.push({
      challengeId: index + 1,
      name: nameEl ? nameEl.textContent.replace(/\s+/g, ' ').trim().slice(0, 200) : '',
      completed: detailSpan ? parseInt(detailSpan.textContent.trim(), 10) || 0 : 0,
      isComplete: !el.classList.contains('incomplete'),
      subtasks: subtasks
    });
  });

  var body = JSON.stringify({
    version: ${IMPORT_PAYLOAD_VERSION},
    leagueId: leagueId,
    accountName: accountName,
    challenges: challenges
  });

  function openTracker() {
    var url = TRACKER + '/#import=' + encodeURIComponent(body);
    if (!window.open(url, '_blank')) location.href = url;
  }

  fetch(TRACKER + '/api/import', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: body
  })
  .then(function(r) {
    return r.json().then(function(data) { return { status: r.status, data: data }; });
  })
  .then(function(res) {
    if (res.data && res.data.ok) {
      alert(res.data.summary || ('Synced ' + res.data.imported + ' challenges.'));
    } else if (res.status === 401) {
      openTracker();
    } else {
      alert('PoE Import failed: ' + ((res.data && res.data.error) || ('HTTP ' + res.status)));
    }
  })
  .catch(openTracker);
})()`.trim();

	return `javascript:${encodeURIComponent(code)}`;
}
