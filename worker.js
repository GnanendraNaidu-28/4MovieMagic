export default {
  async fetch(request) {
    const incoming = new URL(request.url);
    const destination = new URL("http://3.26.211.2");

    destination.pathname = incoming.pathname;
    destination.search = incoming.search;

    return Response.redirect(destination.toString(), 302);
  },
};