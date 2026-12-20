import test from 'node:test';
import assert from 'node:assert/strict';
import { PortfolioData } from '../types/portfolio';
import {
  addEntryToPortfolio,
  addMultipleEntriesToPortfolio,
  countAllFrames,
  extractYouTubeEmbedUrl,
  filterSportsPhotos,
  formatFileSize,
  getCarShootById,
  getPortraitShootById,
  getSportCounts,
  titleFromFilename,
  validateInquiry,
  validateUploadDraft,
  wrapLightboxIndex,
} from './portfolio';

const TEST_EXIF = {
  camera: 'Sony A7 IV',
  lens: '',
  focalLength: '',
  aperture: '',
  shutter: '',
  iso: '',
};

const TEST_PORTFOLIO: PortfolioData = {
  photographerName: 'Pics by Neff',
  location: 'Texas',
  contactEmail: 'evan.neff28@clhstx.net',
  contactPhone: '832-458-8254',
  sportCategories: ['Football', 'Soccer', 'Basketball', 'Baseball', 'Other'],
  sportsPhotos: [
    {
      id: 'sport-fb-1',
      title: 'Fourth Quarter Reach',
      sport: 'Football',
      event: 'Friday Night Matchup',
      imageUrl: '/test/fb.jpg',
      alt: 'Football action',
      location: 'Main Stadium',
      date: 'Oct 2026',
      caption: '',
      aspect: '4/3',
      exif: TEST_EXIF,
    },
    {
      id: 'sport-bb-1',
      title: 'Baseline Elevation',
      sport: 'Basketball',
      event: 'Winter Classic',
      imageUrl: '/test/bb.jpg',
      alt: 'Basketball action',
      location: 'City Arena',
      date: 'Nov 2026',
      caption: '',
      aspect: '4/3',
      exif: TEST_EXIF,
    },
  ],
  carShoots: [
    {
      id: 'shoot-gt3-dusk',
      title: 'Wet Asphalt GT3',
      vehicle: 'Porsche 911 GT3',
      location: 'Downtown',
      date: 'Nov 2026',
      summary: '',
      coverImage: '/test/gt3.jpg',
      coverAlt: 'GT3',
      frames: [
        {
          id: 'gt3-f1',
          title: 'Front',
          imageUrl: '/test/gt3.jpg',
          alt: 'GT3 front',
          location: 'Downtown',
          date: 'Nov 2026',
          caption: '',
          aspect: '16/9',
          exif: TEST_EXIF,
        },
      ],
    },
  ],
  portraitShoots: [
    {
      id: 'portrait-mono-studio',
      title: 'Monochrome Studio',
      subject: 'Marcus D.',
      location: 'Studio Room A',
      date: 'Dec 2026',
      summary: '',
      coverImage: '/test/portrait.jpg',
      coverAlt: 'Portrait',
      frames: [
        {
          id: 'ms-f1',
          title: 'Frame 1',
          imageUrl: '/test/portrait.jpg',
          alt: 'Studio portrait',
          location: 'Studio Room A',
          date: 'Dec 2026',
          caption: '',
          aspect: '3/4',
          exif: TEST_EXIF,
        },
      ],
    },
  ],
  videos: [],
  inquiries: [],
};

test('filterSportsPhotos filters by sport category accurately', () => {
  const all = filterSportsPhotos(TEST_PORTFOLIO.sportsPhotos, 'All');
  assert.equal(all.length, TEST_PORTFOLIO.sportsPhotos.length);

  const football = filterSportsPhotos(TEST_PORTFOLIO.sportsPhotos, 'Football');
  assert.equal(football.length, 1);
  assert.equal(football[0].sport, 'Football');

  const track = filterSportsPhotos(TEST_PORTFOLIO.sportsPhotos, 'Track & Field');
  assert.equal(track.length, 0);
});

test('getSportCounts includes All and every declared sport category', () => {
  const counts = getSportCounts(TEST_PORTFOLIO.sportsPhotos, TEST_PORTFOLIO.sportCategories);
  assert.equal(counts.All, 2);
  assert.equal(counts.Football, 1);
  assert.equal(counts.Soccer, 0);
  assert.equal(counts.Basketball, 1);
  assert.equal(counts.Baseball, 0);
  assert.equal(counts.Other, 0);
});

test('car shoot and portrait photoshoot lookups return matching series', () => {
  const car = getCarShootById(TEST_PORTFOLIO.carShoots, 'shoot-gt3-dusk');
  assert.ok(car);
  assert.equal(car.vehicle, 'Porsche 911 GT3');
  assert.equal(getCarShootById(TEST_PORTFOLIO.carShoots, 'missing'), undefined);

  const portrait = getPortraitShootById(TEST_PORTFOLIO.portraitShoots, 'portrait-mono-studio');
  assert.ok(portrait);
  assert.equal(portrait.title, 'Monochrome Studio');
});

test('wrapLightboxIndex wraps cleanly forwards and backwards', () => {
  assert.equal(wrapLightboxIndex(0, -1, 4), 3);
  assert.equal(wrapLightboxIndex(3, 1, 4), 0);
  assert.equal(wrapLightboxIndex(1, 1, 4), 2);
  assert.equal(wrapLightboxIndex(0, 1, 0), 0);
});

test('validateInquiry catches missing or invalid fields', () => {
  const bad = validateInquiry({
    name: '',
    email: 'not-an-email',
    discipline: 'sports',
    preferredDate: '',
    message: 'hi',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.name);
  assert.ok(bad.errors.email);
  assert.ok(bad.errors.message);

  const good = validateInquiry({
    name: 'Alex Rivera',
    email: 'alex@example.com',
    discipline: 'cars',
    preferredDate: '2026-12-28',
    message: 'Looking to book a golden hour rolling and static car shoot.',
  });
  assert.equal(good.valid, true);
  assert.deepEqual(good.errors, {});
});

test('addEntryToPortfolio adds sports photos into new sport category and car frames into existing shoot', () => {
  const withTrack = addEntryToPortfolio(
    TEST_PORTFOLIO,
    {
      kind: 'sports',
      title: 'Block Start Burst',
      groupName: 'Track & Field',
      subtitle: 'Regional Relays',
      location: 'Track Oval',
      date: 'Dec 2026',
      caption: 'Explosive start in lane four.',
      imageUrl: '/test/track.jpg',
    },
    'track1'
  );
  assert.equal(filterSportsPhotos(withTrack.sportsPhotos, 'Track & Field').length, 1);
  assert.equal(countAllFrames(withTrack), countAllFrames(TEST_PORTFOLIO) + 1);

  const withCarFrame = addEntryToPortfolio(
    TEST_PORTFOLIO,
    {
      kind: 'cars',
      title: 'Rear Quarter Dusk',
      groupName: 'Wet Asphalt GT3',
      location: 'Downtown',
      date: 'Nov 2026',
      caption: 'Rear angle after sunset.',
      imageUrl: '/test/car2.jpg',
    },
    'car2'
  );
  assert.equal(withCarFrame.carShoots.length, TEST_PORTFOLIO.carShoots.length);
  assert.equal(
    withCarFrame.carShoots[0].frames.length,
    TEST_PORTFOLIO.carShoots[0].frames.length + 1
  );

  const withNewCarShoot = addEntryToPortfolio(
    TEST_PORTFOLIO,
    {
      kind: 'cars',
      title: 'Morning Pass',
      groupName: 'Hill Country M3',
      subtitle: 'BMW M3 Touring',
      location: 'Twisties',
      date: 'Dec 2026',
      caption: 'Dawn pull-off frames.',
      imageUrl: '/test/car3.jpg',
    },
    'car3'
  );
  assert.equal(withNewCarShoot.carShoots.length, TEST_PORTFOLIO.carShoots.length + 1);
});

test('validateUploadDraft enforces required fields', () => {
  const invalid = validateUploadDraft({
    kind: 'portraits',
    title: '',
    groupName: '',
    location: '',
    date: '',
    caption: '',
    imageUrl: '',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.title);
  assert.ok(invalid.errors.groupName);
  assert.ok(invalid.errors.imageUrl);

  const badVideo = validateUploadDraft({
    kind: 'video',
    title: 'Short Clip',
    groupName: 'Cars',
    location: '',
    date: '',
    caption: '',
    imageUrl: '',
    videoUrl: 'javascript:alert(1)',
  });
  assert.equal(badVideo.valid, false);
  assert.ok(badVideo.errors.videoUrl);
});

test('extractYouTubeEmbedUrl parses YouTube and Vimeo URLs safely', () => {
  assert.equal(
    extractYouTubeEmbedUrl('https://www.youtube.com/watch?v=dQw4w9WgXcQ'),
    'https://www.youtube.com/embed/dQw4w9WgXcQ'
  );
  assert.equal(
    extractYouTubeEmbedUrl('https://youtu.be/abc123'),
    'https://www.youtube.com/embed/abc123'
  );
  assert.equal(
    extractYouTubeEmbedUrl('https://vimeo.com/76979871'),
    'https://player.vimeo.com/video/76979871'
  );
  assert.equal(extractYouTubeEmbedUrl('https://example.com/video'), null);
});

test('titleFromFilename formats filenames cleanly and formatFileSize handles KB/MB', () => {
  assert.equal(titleFromFilename('friday_night-catch.jpg'), 'Friday Night Catch');
  assert.equal(titleFromFilename('IMG_2048.PNG'), 'IMG 2048');
  assert.equal(titleFromFilename('.jpg'), 'Untitled Photo');
  assert.equal(formatFileSize(512), '1 KB');
  assert.equal(formatFileSize(450 * 1024), '450 KB');
  assert.equal(formatFileSize(2.4 * 1024 * 1024), '2.4 MB');
});

test('addMultipleEntriesToPortfolio creates a single new shoot and preserves upload order', () => {
  const updated = addMultipleEntriesToPortfolio(
    TEST_PORTFOLIO,
    [
      {
        kind: 'cars',
        title: 'Front Profile',
        groupName: 'Canyon M3 Shoot',
        subtitle: 'BMW M3',
        location: 'Hill Country',
        date: 'Dec 2026',
        caption: 'First angle.',
        imageUrl: 'data:image/jpeg;base64,AAA',
      },
      {
        kind: 'cars',
        title: 'Rear Three-Quarter',
        groupName: 'Canyon M3 Shoot',
        subtitle: 'BMW M3',
        location: 'Hill Country',
        date: 'Dec 2026',
        caption: 'Second angle.',
        imageUrl: 'data:image/jpeg;base64,BBB',
      },
    ],
    'batch1'
  );
  assert.equal(updated.carShoots.length, TEST_PORTFOLIO.carShoots.length + 1);
  assert.equal(updated.carShoots[0].title, 'Canyon M3 Shoot');
  assert.equal(updated.carShoots[0].frames.length, 2);
  assert.equal(updated.carShoots[0].frames[0].title, 'Front Profile');
  assert.equal(updated.carShoots[0].frames[1].title, 'Rear Three-Quarter');
});
