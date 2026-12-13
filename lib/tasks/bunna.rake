namespace :bunna do
  desc "Install required neighborhoods and badge definitions"
  task bootstrap_reference_data: :environment do
    ActiveRecord::Base.transaction do
      Neighborhood.install_defaults!
      Badge.install_defaults!
    end

    puts "Reference data ready: #{Neighborhood::DEFAULTS.size} neighborhoods, #{Badge::DEFAULTS.size} badges"
  end

  desc "Create or promote the environment-configured founder to moderator"
  task bootstrap_founder: :environment do
    required = %w[
      BUNNA_FOUNDER_EMAIL
      BUNNA_FOUNDER_HANDLE
      BUNNA_FOUNDER_PASSWORD
    ]
    missing = required.select { |key| ENV[key].blank? }
    abort "Missing #{missing.to_sentence}" if missing.any?

    user = User.find_or_initialize_by(email_address: ENV.fetch("BUNNA_FOUNDER_EMAIL"))
    user.assign_attributes(
      handle: ENV.fetch("BUNNA_FOUNDER_HANDLE"),
      display_name: ENV.fetch("BUNNA_FOUNDER_DISPLAY_NAME", "Bunna Founder"),
      password: ENV.fetch("BUNNA_FOUNDER_PASSWORD"),
      password_confirmation: ENV.fetch("BUNNA_FOUNDER_PASSWORD"),
      trust_level: :moderator
    )
    user.save!
    puts "Moderator ready: @#{user.handle}"
  end

  desc "Import an ignored local shop catalog into development"
  task import_local_shops: :environment do
    abort "Local shop imports are available only in development" unless Rails.env.development?

    importer_email = ENV["BUNNA_LOCAL_IMPORTER_EMAIL"].presence
    abort "Missing BUNNA_LOCAL_IMPORTER_EMAIL" unless importer_email

    catalog = Shop::LocalCatalog.new(
      path: ENV.fetch("BUNNA_LOCAL_SHOPS_FILE", "storage/local_seed_data/shops.csv"),
      contributor: User.find_by!(email_address: importer_email.strip.downcase)
    )
    result = catalog.import!

    puts "Local catalog ready: #{result.shops_count} shops, #{result.photos_count} new photos"
  end

  desc "Report how real check-in attempts land against the verification thresholds"
  task checkin_report: :environment do
    attempts = CheckIn.order(:occurred_at)
    total = attempts.count
    if total.zero?
      puts "No check-in attempts recorded yet."
      next
    end

    def percentiles(values)
      return "n/a" if values.empty?
      sorted = values.compact.sort
      pick = ->(fraction) { sorted[[ (sorted.length * fraction).floor, sorted.length - 1 ].min] }
      "min #{sorted.first} / p50 #{pick.call(0.5)} / p90 #{pick.call(0.9)} / max #{sorted.last}"
    end

    puts "attempts: #{total}"
    attempts.group(:status).count.each { |status, count| puts "  #{status}: #{count}" }
    attempts.where.not(flag_reason: nil).group(:flag_reason).count.each do |reason, count|
      puts "  reason #{reason}: #{count}"
    end

    puts
    puts "accuracy metres (limit #{CheckIn::ACCURACY_LIMIT_METERS}): #{percentiles(attempts.pluck(:accuracy_meters))}"
    puts "distance metres (limit #{CheckIn::DISTANCE_LIMIT_METERS}): #{percentiles(attempts.pluck(:distance_meters))}"

    # What a different accuracy limit would have changed. Only attempts that
    # were also inside the radius could have succeeded, so a looser limit buys
    # nothing for someone who was simply somewhere else.
    puts
    puts "if the accuracy limit moved:"
    [ 100, 150, 200, 300 ].each do |limit|
      rescued = attempts.where(flag_reason: "weak_gps")
        .where(accuracy_meters: ..limit)
        .where(distance_meters: ..CheckIn::DISTANCE_LIMIT_METERS)
        .count
      puts "  #{limit}m: #{rescued} of the weak_gps rejections were also inside the radius"
    end

    genuinely_far = attempts.where(flag_reason: "weak_gps")
      .where("distance_meters > ?", CheckIn::DISTANCE_LIMIT_METERS).count
    puts
    puts "#{genuinely_far} weak_gps rejections were outside the radius anyway — loosening accuracy would not have helped them."
    puts "Treat anything under a few hundred attempts as anecdote, not evidence."
  end

  desc "Copy Active Storage files between services and repoint their blobs (FROM=local TO=r2)"
  task move_storage: :environment do
    from = ENV["FROM"].presence or abort "Missing FROM (e.g. FROM=local)"
    to = ENV["TO"].presence or abort "Missing TO (e.g. TO=r2)"
    abort "FROM and TO are the same service" if from == to
    dry_run = ENV["DRY_RUN"].present?

    source = ActiveStorage::Blob.services.fetch(from.to_sym)
    target = ActiveStorage::Blob.services.fetch(to.to_sym)
    blobs = ActiveStorage::Blob.where(service_name: from)
    puts "#{blobs.count} blobs on #{from}#{" (dry run, nothing copied)" if dry_run}"
    next if dry_run

    moved = missing = 0
    blobs.find_each do |blob|
      # A blob whose file is gone stays where it is, so the report shows it
      # rather than the move quietly pointing it at nothing.
      unless source.exist?(blob.key)
        missing += 1
        puts "missing on #{from}: blob #{blob.id} #{blob.key}"
        next
      end

      # The source file is left in place. Undoing the move is setting
      # service_name back; nothing has to be copied home.
      unless target.exist?(blob.key)
        source.open(blob.key, checksum: blob.checksum, verify: blob.checksum.present?) do |file|
          target.upload(blob.key, file, checksum: blob.checksum, content_type: blob.content_type, filename: blob.filename)
        end
      end
      blob.update_columns(service_name: to)
      moved += 1
      puts "#{moved} moved" if (moved % 100).zero?
    end

    puts "Moved #{moved} blobs from #{from} to #{to}; #{missing} missing on #{from}; #{blobs.count} still on #{from}"
  end

  desc "Render sample share cards (post and story) to a folder, default tmp/share_cards"
  task :sample_share_cards, [ :dir ] => :environment do |_, args|
    dir = Pathname(args[:dir].presence || Rails.root.join("tmp/share_cards"))
    dir.mkpath
    neighborhood = Neighborhood.new(name: "Piassa", name_am: "ፒያሳ")
    shop = Shop.new(id: 17, name: "Tomoca", name_am: "ቶሞካ", neighborhood: neighborhood)
    user = User.new(avatar_seed: "abebe")
    check_in = CheckIn.new(shop: shop, user: user, occurred_at: Time.current)

    ShareCard::FORMATS.each_key do |format|
      path = dir.join("share-card-#{format}.png")
      path.binwrite(ShareCard.new(check_in, format: format).to_png)
      puts "Wrote #{path}"
    end
  end

  desc "Set up a time-boxed café challenge badge: SHOPS=slug,slug,... (every café on a list) or NEIGHBORHOOD=Bole COUNT=5 (any cafés there) [SLUG=bole-10 NAME='Bole 10' STARTS=2026-12-08 ENDS=2026-12-29] (dates in Addis, ENDS exclusive)"
  task challenge: :environment do
    refs = ENV.fetch("SHOPS", "").split(",").map(&:strip).compact_blank
    area = ENV["NEIGHBORHOOD"].presence
    abort "Give either SHOPS=slug,slug,... or NEIGHBORHOOD=Bole COUNT=5" if refs.empty? == area.nil?

    zone = Time.find_zone(User::COFFEE_DAY_ZONE)
    starts_at = zone.parse(ENV.fetch("STARTS", "2026-12-08"))
    ends_at = zone.parse(ENV.fetch("ENDS", "2026-12-29"))
    name = ENV.fetch("NAME", "Bole 10")
    slug = ENV.fetch("SLUG", "bole-10")
    last_day = (ends_at - 1.second).strftime("%b %-d")

    if area
      neighborhood = Neighborhood.find_by(name: area) || abort("No neighborhood #{area.inspect}")
      count = Integer(ENV.fetch("COUNT", "5"), exception: false) || abort("COUNT must be a whole number")
      badge = Badge.install_area_challenge!(
        slug: slug, name: name, neighborhood: neighborhood, count: count,
        description: ENV["DESCRIPTION"].presence || "Collect a stamp at #{count} different #{neighborhood.name} cafés by #{last_day}.",
        starts_at: starts_at, ends_at: ends_at
      )
      puts "#{badge.name} (#{badge.slug}): any #{count} #{neighborhood.name} cafés, #{starts_at.strftime('%b %-d')} to #{last_day}"
    else
      shops = refs.map do |ref|
        Shop.find_by(slug: ref) || Shop.find_by(id: Integer(ref, exception: false)) || abort("No café #{ref.inspect}")
      end.uniq
      badge = Badge.install_challenge!(
        slug: slug, name: name,
        description: ENV["DESCRIPTION"].presence || "Collect a stamp at all #{shops.size} #{name} cafés by #{last_day}.",
        shops: shops, starts_at: starts_at, ends_at: ends_at
      )
      puts "#{badge.name} (#{badge.slug}): #{shops.size} cafés, #{starts_at.strftime('%b %-d')} to #{last_day}"
      shops.each { |shop| puts "  #{shop.slug}  #{shop.name}" }
    end
  end

  desc "Print a tracked Mini App link for a post or poster: SOURCE=ig-addiscoffee [SHOP=slug]"
  task link: :environment do
    source = LaunchLink.clean_source(ENV["SOURCE"])
    abort "Give the link a source tag: SOURCE=ig-addiscoffee (a-z, 0-9 and -, up to 40)" unless source

    shop = ENV["SHOP"].presence&.then { |ref| Shop.find_by(slug: ref) || Shop.find_by(id: Integer(ref, exception: false)) || abort("No café #{ref.inspect}") }
    puts LaunchLink.url(base_url: ENV.fetch("PUBLIC_BASE_URL", "http://localhost:3000"), shop: shop&.id, source: source)
  end
  # NEIGHBORHOODS="Bole,Rwanda" → those neighbourhoods; default Bole.
  def gap_neighborhoods
    names = ENV.fetch("NEIGHBORHOODS", "Bole").split(",").map(&:strip).compact_blank
    names.map { |name| Neighborhood.find_by(name: name) || abort("No neighborhood #{name.inspect}") }
  end

  desc "List what a neighbourhood's live cafés are missing: NEIGHBORHOODS=Bole[,Rwanda,...]"
  task data_gaps: :environment do
    gap_neighborhoods.each do |neighborhood|
      gaps = Shop::Gaps.new(neighborhood)
      summary = gaps.summary
      puts "#{neighborhood.name}: #{summary[:complete]}/#{summary[:shops]} complete · no photo #{summary[:missing_photo]} · " \
        "weak landmark #{summary[:weak_landmark]} (#{summary[:suggested_landmark]} suggested) · duplicate pairs #{summary[:duplicate_pairs]}"
      gaps.rows.select(&:missing_photo).each { |row| puts "  no photo   ##{row.shop.id} #{row.shop.name}" }
      gaps.rows.select(&:weak_landmark).each do |row|
        puts "  landmark   ##{row.shop.id} #{row.shop.name}: #{row.shop.landmark.inspect} -> #{row.suggestion.inspect}"
      end
      gaps.duplicate_pairs.each do |shop, other|
        puts "  duplicate  ##{shop.id} #{shop.name} <> ##{other.id} #{other.name} (#{shop.distance_from(latitude: other.latitude, longitude: other.longitude)} m)"
      end
    end
  end

  desc "Replace weak landmarks with the suggested ones (dry run unless APPLY=1): NEIGHBORHOODS=Bole[,...]"
  task fill_landmarks: :environment do
    apply = ENV["APPLY"] == "1"
    changed = skipped = 0
    gap_neighborhoods.each do |neighborhood|
      Shop::Gaps.new(neighborhood).rows.select(&:weak_landmark).each do |row|
        unless row.suggestion
          skipped += 1
          puts "  skip  ##{row.shop.id} #{row.shop.name}: no landmark close enough"
          next
        end
        puts "  #{apply ? "set " : "would"} ##{row.shop.id} #{row.shop.name}: #{row.shop.landmark.inspect} -> #{row.suggestion.inspect}"
        row.shop.update_columns(landmark: row.suggestion, updated_at: Time.current) if apply
        changed += 1
      end
    end
    puts "#{apply ? "Updated" : "Would update"} #{changed} landmarks; #{skipped} had no suggestion.#{" Run again with APPLY=1 to save." unless apply}"
  end
end
