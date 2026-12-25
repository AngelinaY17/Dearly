# Dearly

Dearly is a small, self-contained Christmas greeting card maker built with HTML, CSS, and JavaScript. It uses the artwork in `Photos/` and runs directly in a modern browser.

## Use it

Open `index.html` in a browser. Choose one of the cards, switch between its envelope, front, back, and inserts, and write a message on an insert. Each insert follows the supplied ruled lines and holds up to eight lines. Shift+Enter adds a blank ruled line. Drag text overlays to reposition them and drag their corner handles to resize. Add a recipient address and use **Save card to gallery** to keep the address and personalized message with the card. Set an **Envelope title** to show it above the sealed envelope and as the caption beneath the revealed card. Copying a share link creates a recipient view that starts at the sealed envelope. Click the envelope to open it, then click the card to flip between its front and written insert.

Upload any number of images, choose Front, Back, or Insert for each one, then apply them to the matching card pages. Each uploaded insert creates its own insert page. The first **Save card to gallery** saves a personalized card; later clicks update that same saved card. Use **Save template** for reusable designs. Gallery items can be loaded or duplicated. Use **Export card** to save editable JSON and **Import card** to load it later. **Download PNG** exports the front, back, and each insert as separate panels in one image. Share links encode the card design and message in the URL, so uploaded images can create long links.

The sealed envelope uses `Photos/Envelope-seal.png`, and its postage decoration uses `Photos/stamp.png`. The envelope title is blank until the sender adds one; the recipient name appears beside the stamp. The site has no server component. The Email action opens your email application with a share link; it does not send email itself.
