# Serves a stored share card by its token. Telegram's servers fetch these
# without signing in. Cached for a day: a new ShareCard::VERSION re-renders
# under the same token, so caches catch up by the next day. The .jpg is what
# Telegram gets in a chat; the .png is for saving and stories.
class ShareImagesController < ActionController::API
  def show
    image = ShareImage.find_by!(token: params[:token])

    response.headers["X-Robots-Tag"] = "noindex"
    expires_in 1.day, public: true
    if params[:format] == "jpg"
      send_data jpeg_for(image), type: "image/jpeg", disposition: "inline", filename: image.png.filename.to_s.sub(/\.png\z/, ".jpg")
    else
      send_data image.png.download, type: "image/png", disposition: "inline", filename: image.png.filename.to_s
    end
  rescue ActiveRecord::RecordNotFound
    head :not_found
  rescue ShareCard::RenderError => error
    Rails.logger.warn("[share_images] #{error.message}")
    head :service_unavailable
  end

  private
    # The JPEG Telegram fetches for a chat message (see ShareCard.jpeg_from),
    # made from the stored PNG and kept until the card is drawn again.
    def jpeg_for(image)
      Rails.cache.fetch([ "share_image_jpg", image.token, image.png.blob.checksum ], expires_in: 30.days) do
        ShareCard.jpeg_from(image.png.download)
      end
    end
end
