function validateVerificationLink(href, supabaseOrigin, callback) {
  const url = new URL(href);
  const query = url.searchParams;
  if (
    url.origin !== supabaseOrigin ||
    url.username ||
    url.password ||
    url.hash ||
    url.pathname !== "/auth/v1/verify" ||
    query.getAll("type").length !== 1 ||
    query.get("type") !== "signup" ||
    query.getAll("token").length !== 1 ||
    !query.get("token") ||
    query.getAll("redirect_to").length !== 1 ||
    query.get("redirect_to") !== callback
  ) {
    throw new Error(
      "The confirmation link has an unexpected verification target",
    );
  }
  return url.href;
}

function validateCallbackRedirect(location, callback) {
  const url = new URL(location);
  if (
    `${url.origin}${url.pathname}` !== callback ||
    url.username ||
    url.password ||
    url.hash ||
    url.searchParams.size !== 1 ||
    !url.searchParams.get("code")
  ) {
    throw new Error(
      "Supabase did not redirect to the approved Preview callback",
    );
  }
  return url.href;
}

module.exports = { validateVerificationLink, validateCallbackRedirect };
